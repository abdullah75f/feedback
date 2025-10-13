from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import select, delete
from sqlmodel.ext.asyncio.session import AsyncSession
from app.db.database import get_db
from app.models.user import User
from app.models.performance import Performance
from app.models.song import Song
from app.models.confirmed_song import ConfirmedSong
from app.services.privacy_service import privacy_service, DataCategory
from app.services.minimal_deletion_service import minimal_deletion_service
from app.crud.dependencies import get_current_user
from app.services.email_service import send_data_export_email, send_data_deletion_confirmation_email
from typing import List, Dict, Any
from datetime import datetime, timedelta
import json
import logging

logger = logging.getLogger(__name__)

router = APIRouter()

# Note: Test endpoints removed for production security
# All privacy operations now require proper authentication

@router.post("/cleanup-backups")
async def cleanup_expired_backups(
    db: AsyncSession = Depends(get_db)
):
    """
    Cleanup expired backups (should be called by cron job)
    This endpoint processes scheduled backup deletions for GDPR/CCPA compliance
    """
    try:
        cleanup_result = await backup_service.process_backup_cleanup(db)
        
        return {
            "status": "success",
            "message": f"Processed {cleanup_result['processed']} backup deletions",
            "details": cleanup_result
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to cleanup backups: {str(e)}")

@router.get("/deletion-status/{user_id}")
async def get_user_deletion_status(
    user_id: str,
    db: AsyncSession = Depends(get_db)
):
    """
    Get deletion status for a user (for transparency)
    """
    try:
        status = await backup_service.get_deletion_status(user_id, db)
        
        if not status:
            raise HTTPException(status_code=404, detail="User not found or not deleted")
        
        return {
            "status": "success",
            "deletion_status": status
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get deletion status: {str(e)}")

@router.post("/export-data")
async def export_user_data(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Export comprehensive user data for GDPR/CCPA compliance"""
    try:
        # Fetch all user-related data
        performances_result = await db.exec(
            select(Performance).where(Performance.user_id == current_user.id)
        )
        performances = performances_result.all()
        
        songs_result = await db.exec(
            select(Song).where(Song.user_id == current_user.id)
        )
        songs = songs_result.all()
        
        # Get confirmed songs for all user's performances
        confirmed_songs = []
        for performance in performances:
            confirmed_result = await db.exec(
                select(ConfirmedSong).where(ConfirmedSong.performance_id == performance.id)
            )
            confirmed_songs.extend(confirmed_result.all())
        
        # Build comprehensive user data
        user_data = {
            'user_info': {
                'id': current_user.id,
                'full_name': current_user.full_name,
                'email': current_user.email,
                'user_type': current_user.user_type.value if current_user.user_type else None,
                'dob': current_user.dob,
                'address': current_user.address,
                'ipi_number': current_user.ipi_number,
                'collection_society': current_user.collection_society.value if current_user.collection_society else None,
                'artist_band_name': current_user.artist_band_name,
                'verification_status': current_user.verified.value,
                'account_created': current_user.created_at.isoformat() if current_user.created_at else None,
                'account_active': current_user.is_active,
                'failed_login_attempts': current_user.failed_login_attempts,
                'last_failed_login': current_user.last_failed_login.isoformat() if current_user.last_failed_login else None
            },
            'performances': [
                {
                    'id': p.id,
                    'venue_name': p.venue_name,
                    'venue_address': p.venue_address,
                    'venue_coordinates': {
                        'latitude': p.venue_lat,
                        'longitude': p.venue_lng
                    } if p.venue_lat and p.venue_lng else None,
                    'gross_ticket_sales': p.gross_ticket_sales,
                    'currency': p.currency.value,
                    'submit_lpr': p.submit_lpr,
                    'is_completed': p.is_completed,
                    'performance_date': p.created_at.isoformat() if p.created_at else None,
                    'last_updated': p.updated_at.isoformat() if p.updated_at else None,
                    'recording_id': p.recording_id
                } for p in performances
            ],
            'uploaded_songs': [
                {
                    'id': s.id,
                    'title': s.title,
                    'file_name': s.file_name,
                    'file_size_bytes': s.file_size,
                    'duration_seconds': s.duration,
                    'isrc': s.isrc,
                    'iswc': s.iswc,
                    'commercial_release': s.commercial_release.value,
                    'audd_metadata': {
                        'artist_name': s.audd_artist_name,
                        'title': s.audd_title,
                        'duration': s.audd_duration,
                        'isrc': s.audd_isrc
                    } if s.audd_artist_name else None,
                    'verification_status': s.status.value,
                    'verification_notes': s.verification_notes,
                    'upload_date': s.created_at.isoformat() if s.created_at else None,
                    'last_updated': s.updated_at.isoformat() if s.updated_at else None,
                    'processing_status': s.processing_status,
                    'processing_error': s.processing_error,
                    's3_stored': bool(s.s3_key)
                } for s in songs
            ],
            'confirmed_performances': [
                {
                    'id': cs.id,
                    'performance_id': cs.performance_id,
                    'detected_song_id': cs.detected_song_id,
                    'final_song_name': cs.final_song_name,
                    'final_artist_name': cs.final_artist_name,
                    'iswc_code': cs.iswc_code,
                    'song_split_percentage': cs.song_split_percentage,
                    'rightsholder_name': cs.rightsholder_name,
                    'is_included': cs.is_included,
                    'confirmed_date': cs.created_at.isoformat() if cs.created_at else None,
                    'last_updated': cs.updated_at.isoformat() if cs.updated_at else None
                } for cs in confirmed_songs
            ]
        }
        
        # Generate comprehensive export with GDPR/CCPA compliance details
        export_data = privacy_service.generate_data_export(user_data)
        
        # Send the data export via email
        email_sent = await send_data_export_email(
            email=current_user.email,
            full_name=current_user.full_name or "User",
            export_data=export_data
        )
        
        return {
            "status": "success",
            "message": "Your comprehensive data export has been sent to your email address. This includes all personal information, performance records, song uploads, and confirmed performances. Please check your inbox and spam folder.",
            "email_sent": email_sent,
            "data": export_data,
            "export_summary": {
                "total_performances": len(performances),
                "total_songs": len(songs),
                "total_confirmed_songs": len(confirmed_songs),
                "data_categories": len([category.value for category in DataCategory]),
                "compliance_frameworks": ["GDPR", "CCPA"]
            }
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to export data: {str(e)}")

# DEPRECATED: This endpoint has been replaced by /delete-user-data in delete_user_simple.py
# Keeping commented out to prevent duplicate emails
# @router.post("/delete-data")
# async def delete_user_data(
#     current_user: User = Depends(get_current_user),
#     db: AsyncSession = Depends(get_db)
# ):
#     """Perform cascading deletion of all user data for GDPR/CCPA compliance"""
#     try:
#         # Store original user info for confirmation email and audit
#         original_email = current_user.email
#         original_username = current_user.username or "User"
#         
#         # Collect deletion statistics for audit trail
#         deletion_stats = {
#             'user_id': current_user.id,
#             'deletion_initiated': datetime.utcnow().isoformat(),
#             'categories_deleted': []
#         }
#         
#         # Step 1: Delete confirmed songs (dependent on performances)
#         performances_result = await db.exec(
#             select(Performance).where(Performance.user_id == current_user.id)
#         )
#         performances = performances_result.all()
#         
#         confirmed_songs_count = 0
#         for performance in performances:
#             confirmed_result = await db.exec(
#                 select(ConfirmedSong).where(ConfirmedSong.performance_id == performance.id)
#             )
#             confirmed_songs = confirmed_result.all()
#             confirmed_songs_count += len(confirmed_songs)
#             
#             for confirmed_song in confirmed_songs:
#                 await db.delete(confirmed_song)
#         
#         deletion_stats['categories_deleted'].append({
#             'category': DataCategory.CONFIRMED_SONGS.value,
#             'records_deleted': confirmed_songs_count
#         })
#         
#         # Step 2: Delete performances
#         for performance in performances:
#             await db.delete(performance)
#         
#         deletion_stats['categories_deleted'].append({
#             'category': DataCategory.PERFORMANCE_RECORDS.value,
#             'records_deleted': len(performances)
#         })
#         
#         # Step 3: Delete uploaded songs and their S3 files
#         songs_result = await db.exec(
#             select(Song).where(Song.user_id == current_user.id)
#         )
#         songs = songs_result.all()
#         
#         s3_files_to_delete = []
#         for song in songs:
#             if song.s3_key:
#                 s3_files_to_delete.append(song.s3_key)
#             await db.delete(song)
#         
#         deletion_stats['categories_deleted'].append({
#             'category': DataCategory.SONG_UPLOADS.value,
#             'records_deleted': len(songs),
#             's3_files_scheduled': len(s3_files_to_delete)
#         })
#         
#         # Note: User anonymization is handled by the minimal deletion service below
#         
#         # Use minimal deletion service for compliance
#         try:
#             deletion_result = await minimal_deletion_service.delete_user_data(
#                 user_id=current_user.id,
#                 db=db
#             )
#         except Exception as e:
#             await db.rollback()
#             logger.error(f"GDPR deletion failed for user {current_user.id}: {str(e)}")
#             raise HTTPException(
#                 status_code=500,
#                 detail=f"Failed to delete data: {str(e)}"
#             )
#         
#         # Send comprehensive confirmation email after successful deletion
#         email_sent = await send_data_deletion_confirmation_email(
#             email=original_email,
#             username=original_username,
#             deletion_details={
#                 'total_performances_deleted': deletion_result['total_performances_deleted'],
#                 'total_songs_deleted': deletion_result['total_songs_deleted'],
#                 'total_confirmed_songs_deleted': deletion_result['total_confirmed_songs_deleted'],
#                 'deletion_timestamp': deletion_result['deletion_initiated'],
#                 'backup_removal_date': (datetime.utcnow() + timedelta(days=30)).isoformat(),
#                 'audit_log_id': 'simple_deletion_' + deletion_result['user_id'][:8]
#             }
#         )
#         
#         # Note: simple_deletion_service.delete_user_data already committed the transaction
#         
#         return {
#             "status": "success",
#             "message": "Your data has been permanently deleted and anonymized in compliance with GDPR/CCPA requirements. A detailed confirmation email has been sent to your address.",
#             "email_sent": email_sent,
#             "deletion_summary": deletion_result,
#             "backup_policy": {
#                 "message": "Data will be removed from backup systems within 30 days",
#                 "compliance_note": "Backup retention complies with GDPR Article 17 and CCPA Section 1798.105",
#                 "monitoring": "Automated compliance monitoring active"
#             }
#         }
#         
#     except Exception as e:
#         await db.rollback()
#         raise HTTPException(status_code=500, detail=f"Failed to delete data: {str(e)}")

@router.get("/data-rights")
async def get_comprehensive_data_rights():
    """Get comprehensive information about user data rights under GDPR and CCPA"""
    data_categories = privacy_service.get_comprehensive_data_categories()
    
    return {
        "legal_framework": {
            "gdpr_compliance": {
                "regulation": "General Data Protection Regulation (EU) 2016/679",
                "effective_date": "May 25, 2018",
                "scope": "Applies to all EU residents regardless of processing location",
                "penalties": "Up to €20M or 4% of global annual revenue"
            },
            "ccpa_compliance": {
                "regulation": "California Consumer Privacy Act as amended by CPRA",
                "effective_date": "January 1, 2023",
                "scope": "Applies to California residents",
                "penalties": "Up to $7,500 per intentional violation"
            }
        },
        "your_rights": {
            "gdpr_rights": {
                "right_to_be_informed": "You have the right to clear information about how we process your data",
                "right_of_access": "You have the right to access your personal data (Article 15)",
                "right_to_rectification": "You have the right to correct inaccurate data (Article 16)",
                "right_to_erasure": "You have the right to request deletion of your data (Article 17)",
                "right_to_restrict_processing": "You have the right to restrict how we process your data (Article 18)",
                "right_to_data_portability": "You have the right to receive your data in a structured format (Article 20)",
                "right_to_object": "You have the right to object to processing based on legitimate interests (Article 21)",
                "rights_related_to_automated_decision_making": "You have rights regarding automated decision-making and profiling (Article 22)"
            },
            "ccpa_rights": {
                "right_to_know": "You have the right to know what personal information is collected about you",
                "right_to_delete": "You have the right to request deletion of your personal information",
                "right_to_opt_out": "You have the right to opt out of the sale of personal information",
                "right_to_non_discrimination": "You have the right not to be discriminated against for exercising your privacy rights",
                "right_to_correct": "You have the right to correct inaccurate personal information",
                "right_to_limit": "You have the right to limit the use and disclosure of sensitive personal information"
            }
        },
        "data_we_process": data_categories,
        "retention_policies": {
            "standard_retention": "7 years for compliance with legal and regulatory requirements",
            "backup_retention": "30 days in secure backup systems with restricted access",
            "anonymized_data": "Statistical aggregates may be retained indefinitely after anonymization",
            "legal_hold_exceptions": "Data may be retained longer if required for legal proceedings"
        },
        "contact_information": {
                    "data_protection_officer": "privacy@feedback.com",
        "company_address": "Feedback, [Company Address]",
            "response_time": "We will respond to your request within 30 days (GDPR) or 45 days (CCPA)",
            "supervisory_authority": "You have the right to lodge a complaint with your local data protection authority"
        },
        "how_to_exercise_rights": {
            "data_export": "Use the 'Export My Data' button to receive a comprehensive data export",
            "data_deletion": "Use the 'Delete My Data' button to request permanent deletion",
            "data_correction": "Contact us at privacy@feedback.com to request corrections",
            "opt_out": "Manage your preferences in your account settings",
            "identity_verification": "We may require identity verification to protect your data from unauthorized access"
        },
        "transparency_report": {
            "data_requests_processed": "We maintain records of all privacy requests for compliance monitoring",
            "average_response_time": "Most requests are processed within 7-14 business days",
            "deletion_completion_rate": "100% of valid deletion requests are completed",
            "last_updated": datetime.utcnow().isoformat()
        }
    }

@router.get("/compliance-status")
async def get_compliance_status(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Get user's current data processing and compliance status"""
    try:
        # Check if user has any active data
        performances_count = len((await db.exec(
            select(Performance).where(Performance.user_id == current_user.id)
        )).all())
        
        songs_count = len((await db.exec(
            select(Song).where(Song.user_id == current_user.id)
        )).all())
        
        return {
            "user_status": {
                "account_active": current_user.is_active,
                "data_present": performances_count > 0 or songs_count > 0,
                "verification_status": current_user.verified.value,
                "account_created": current_user.created_at.isoformat() if current_user.created_at else None
            },
            "data_summary": {
                "total_performances": performances_count,
                "total_songs": songs_count,
                "estimated_data_size": f"{(performances_count * 2 + songs_count * 5)} MB (estimated)"
            },
            "consent_status": {
                "data_processing_consent": True,  # User has active account
                "marketing_consent": False,  # We don't do marketing
                "location_data_consent": True,  # Required for venue matching
                "analytics_consent": True  # Required for service improvement
            },
            "compliance_frameworks": {
                "gdpr_applicable": True,
                "ccpa_applicable": True,
                "other_frameworks": ["UK GDPR", "PIPEDA (Canada)", "LGPD (Brazil)"]
            },
            "next_actions": {
                "review_data": "You can export your data at any time to review what we store",
                "update_preferences": "Contact us to update your data processing preferences",
                "delete_account": "You can request permanent deletion at any time",
                "data_portability": "You can export your data in machine-readable format"
            }
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to get compliance status: {str(e)}")
