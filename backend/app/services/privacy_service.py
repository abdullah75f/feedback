import hashlib
import hmac
import base64
import json
import logging
from datetime import datetime, timedelta
from typing import Dict, Any, Optional, List, Union
from cryptography.fernet import Fernet
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
import os
import uuid
from enum import Enum

logger = logging.getLogger(__name__)

class DataCategory(Enum):
    PERSONAL_INFORMATION = "personal_information"
    PERFORMANCE_RECORDS = "performance_records"
    SONG_UPLOADS = "song_uploads"
    LOCATION_DATA = "location_data"
    AUDIO_METADATA = "audio_metadata"
    AUTHENTICATION_DATA = "authentication_data"
    FINANCIAL_DATA = "financial_data"
    CONFIRMED_SONGS = "confirmed_songs"
    VENUE_DATA = "venue_data"
    ENCRYPTED_FILES = "encrypted_files"

class DeletionStatus(Enum):
    PENDING = "pending"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    FAILED = "failed"
    SCHEDULED_FOR_BACKUP_REMOVAL = "scheduled_for_backup_removal"

class PrivacyService:
    def __init__(self):
        # In production, these should be stored securely in environment variables
        self.secret_key = os.getenv('ENCRYPTION_KEY', Fernet.generate_key())
        self.fernet = Fernet(self.secret_key)
        # GDPR/CCPA compliance settings
        self.data_retention_years = 7
        self.backup_retention_days = 30
        self.anonymization_fields = [
            'email', 'phone_number', 'address', 'dob', 'username',
            'artist_band_name', 'ipi_number', 'reset_code'
        ]
        
    def encrypt_data(self, data: Dict[str, Any]) -> str:
        """Encrypt sensitive data before storage/transmission"""
        try:
            json_data = json.dumps(data)
            encrypted_data = self.fernet.encrypt(json_data.encode())
            return base64.urlsafe_b64encode(encrypted_data).decode()
        except Exception as e:
            logger.error(f"Encryption error: {e}")
            return json.dumps(data)  # Fallback to plain JSON
            
    def decrypt_data(self, encrypted_data: str) -> Dict[str, Any]:
        """Decrypt sensitive data"""
        try:
            decoded_data = base64.urlsafe_b64decode(encrypted_data.encode())
            decrypted_data = self.fernet.decrypt(decoded_data)
            return json.loads(decrypted_data.decode())
        except Exception as e:
            logger.error(f"Decryption error: {e}")
            return {}
            
    def hash_personal_data(self, data: str) -> str:
        """Hash personal data for anonymization"""
        salt = os.getenv('HASH_SALT', 'default_salt')
        return hashlib.sha256((data + salt).encode()).hexdigest()
        
    def generate_consent_token(self, user_id: str, consent_type: str) -> str:
        """Generate consent token for GDPR compliance"""
        timestamp = datetime.utcnow().isoformat()
        data = f"{user_id}:{consent_type}:{timestamp}"
        signature = hmac.new(
            self.secret_key,
            data.encode(),
            hashlib.sha256
        ).hexdigest()
        return f"{data}:{signature}"
        
    def verify_consent_token(self, token: str) -> Optional[Dict[str, str]]:
        """Verify consent token"""
        try:
            parts = token.split(':')
            if len(parts) != 4:
                return None
                
            user_id, consent_type, timestamp, signature = parts
            data = f"{user_id}:{consent_type}:{timestamp}"
            expected_signature = hmac.new(
                self.secret_key,
                data.encode(),
                hashlib.sha256
            ).hexdigest()
            
            if hmac.compare_digest(signature, expected_signature):
                return {
                    'user_id': user_id,
                    'consent_type': consent_type,
                    'timestamp': timestamp
                }
            return None
        except Exception:
            return None
            
    def anonymize_user_data(self, user_data: Dict[str, Any]) -> Dict[str, Any]:
        """Anonymize user data for GDPR compliance"""
        anonymized = user_data.copy()
        
        # Hash personal identifiers
        if 'email' in anonymized:
            anonymized['email'] = self.hash_personal_data(anonymized['email'])
        if 'phone' in anonymized:
            anonymized['phone'] = self.hash_personal_data(anonymized['phone'])
        if 'name' in anonymized:
            anonymized['name'] = self.hash_personal_data(anonymized['name'])
            
        return anonymized
        
    def check_data_retention_policy(self, created_at: datetime) -> bool:
        """Check if data should be retained based on retention policy"""
        # Example: Delete data older than 7 years
        retention_period = timedelta(days=7*365)
        return datetime.utcnow() - created_at < retention_period
        
    def generate_data_export(self, user_data: Dict[str, Any]) -> Dict[str, Any]:
        """Generate GDPR-compliant data export with comprehensive user data"""
        export_data = {
            'export_metadata': {
            'export_date': datetime.utcnow().isoformat(),
                'export_id': str(uuid.uuid4()),
                'compliance_frameworks': ['GDPR Article 20', 'CCPA Section 1798.110'],
                'data_controller': 'Feedback',
                'legal_basis': 'Consent and Legitimate Interest'
            },
            'user_data': user_data,
            'data_categories': [category.value for category in DataCategory],
            'gdpr_rights': {
                'right_to_access': 'You have the right to access your personal data',
                'right_to_rectification': 'You have the right to correct inaccurate data',
                'right_to_erasure': 'You have the right to request deletion of your data',
                'right_to_portability': 'You have the right to receive your data in a structured format',
                'right_to_restrict_processing': 'You have the right to restrict how we process your data',
                'right_to_object': 'You have the right to object to processing based on legitimate interests'
            },
            'ccpa_rights': {
                'right_to_know': 'You have the right to know what personal information is collected',
                'right_to_delete': 'You have the right to request deletion of your personal information',
                'right_to_opt_out': 'You have the right to opt out of the sale of personal information',
                'right_to_non_discrimination': 'You have the right not to be discriminated against for exercising your rights'
            },
            'retention_policy': {
                'standard_retention': f'{self.data_retention_years} years for compliance with legal obligations',
                'backup_retention': f'{self.backup_retention_days} days in secure backups with access restrictions',
                'anonymization_policy': 'Data is anonymized after account deletion while maintaining statistical aggregates'
            },
            'data_processing_purposes': [
                'Service provision and account management',
                'Performance tracking and royalty calculation',
                'Legal compliance and fraud prevention',
                'Service improvement and analytics'
            ],
            'third_party_sharing': {
                'collection_societies': 'Performance data shared with collection societies for royalty distribution',
                'venue_services': 'Location data used for venue identification services',
                'email_services': 'Contact information used for service communications',
                'cloud_storage': 'Encrypted data stored in secure cloud infrastructure'
            }
        }
        
        # Add data size and record counts for transparency
        if 'user_info' in user_data:
            export_data['data_summary'] = {
                'total_performances': len(user_data.get('performances', [])),
                'total_songs': len(user_data.get('songs', [])),
                'account_age_days': self._calculate_account_age(user_data.get('user_info', {}).get('created_at')),
                'last_activity': user_data.get('user_info', {}).get('last_login', 'Unknown')
            }
        
        return export_data
        
    def _calculate_account_age(self, created_at_str: Optional[str]) -> int:
        """Calculate account age in days"""
        if not created_at_str:
            return 0
        try:
            created_at = datetime.fromisoformat(created_at_str.replace('Z', '+00:00'))
            return (datetime.utcnow() - created_at.replace(tzinfo=None)).days
        except:
            return 0
    
    def create_deletion_audit_log(self, user_id: str, deletion_details: Dict[str, Any]) -> Dict[str, Any]:
        """Create audit log for GDPR deletion compliance"""
        return {
            'deletion_id': str(uuid.uuid4()),
            'user_id': user_id,
            'deletion_timestamp': datetime.utcnow().isoformat(),
            'deletion_details': deletion_details,
            'compliance_status': DeletionStatus.COMPLETED.value,
            'legal_basis': 'GDPR Article 17 - Right to Erasure',
            'backup_removal_scheduled': datetime.utcnow() + timedelta(days=self.backup_retention_days),
            'retention_exceptions': {
                'financial_records': 'Retained for 7 years per tax law requirements',
                'fraud_prevention': 'Anonymized identifiers retained for security purposes'
            }
        }
    
    def get_comprehensive_data_categories(self) -> List[Dict[str, Any]]:
        """Get detailed information about all data categories we process"""
        return [
            {
                'category': DataCategory.PERSONAL_INFORMATION.value,
                'description': 'Name, email, phone, address, date of birth',
                'legal_basis': 'Contract performance and consent',
                'retention_period': f'{self.data_retention_years} years',
                'sensitive': True
            },
            {
                'category': DataCategory.AUTHENTICATION_DATA.value,
                'description': 'Hashed passwords, login attempts, account security',
                'legal_basis': 'Legitimate interest (security)',
                'retention_period': 'Until account deletion',
                'sensitive': True
            },
            {
                'category': DataCategory.PERFORMANCE_RECORDS.value,
                'description': 'Performance dates, venues, ticket sales, setlists',
                'legal_basis': 'Contract performance',
                'retention_period': f'{self.data_retention_years} years',
                'sensitive': False
            },
            {
                'category': DataCategory.SONG_UPLOADS.value,
                'description': 'Audio files, metadata, ISRC codes, artist information',
                'legal_basis': 'Contract performance',
                'retention_period': f'{self.data_retention_years} years',
                'sensitive': False
            },
            {
                'category': DataCategory.LOCATION_DATA.value,
                'description': 'GPS coordinates, venue addresses, geolocation data',
                'legal_basis': 'Consent and legitimate interest',
                'retention_period': f'{self.data_retention_years} years',
                'sensitive': True
            },
            {
                'category': DataCategory.FINANCIAL_DATA.value,
                'description': 'Ticket sales figures, currency information, royalty calculations',
                'legal_basis': 'Legal obligation and contract performance',
                'retention_period': f'{self.data_retention_years} years (legal requirement)',
                'sensitive': True
            },
            {
                'category': DataCategory.AUDIO_METADATA.value,
                'description': 'Audio fingerprints, duration, technical specifications',
                'legal_basis': 'Contract performance',
                'retention_period': f'{self.data_retention_years} years',
                'sensitive': False
            },
            {
                'category': DataCategory.VENUE_DATA.value,
                'description': 'Venue names, addresses, location details',
                'legal_basis': 'Contract performance',
                'retention_period': f'{self.data_retention_years} years',
                'sensitive': False
            },
            {
                'category': DataCategory.CONFIRMED_SONGS.value,
                'description': 'User-confirmed song matches, ISWC codes, split percentages',
                'legal_basis': 'Contract performance',
                'retention_period': f'{self.data_retention_years} years',
                'sensitive': False
            },
            {
                'category': DataCategory.ENCRYPTED_FILES.value,
                'description': 'Encrypted audio files stored in cloud storage',
                'legal_basis': 'Contract performance',
                'retention_period': f'{self.data_retention_years} years',
                'sensitive': True
            }
        ]
    
    def generate_backup_deletion_schedule(self, user_id: str) -> Dict[str, Any]:
        """Generate schedule for removing data from backups after primary deletion"""
        return {
            'user_id': user_id,
            'primary_deletion_completed': datetime.utcnow().isoformat(),
            'backup_retention_expires': (datetime.utcnow() + timedelta(days=self.backup_retention_days)).isoformat(),
            'backup_systems': [
                {'system': 'daily_backups', 'retention_days': 30, 'auto_purge': True},
                {'system': 'weekly_backups', 'retention_days': 90, 'manual_review_required': True},
                {'system': 'disaster_recovery', 'retention_days': 365, 'legal_hold_check_required': True}
            ],
            'compliance_notes': 'Data marked for deletion in backup systems. Will be permanently removed when backup retention periods expire.',
            'monitoring': {
                'next_review_date': (datetime.utcnow() + timedelta(days=7)).isoformat(),
                'automated_alerts': True,
                'compliance_officer_notification': True
            }
        }

# Global instance
privacy_service = PrivacyService()
