from sqlmodel import SQLModel, Field, Relationship
from typing import Optional, Dict, Any, List
from datetime import datetime, timezone
import enum
import uuid
import json

class AuditAction(enum.Enum):
    CREATE = "create"
    UPDATE = "update"
    DELETE = "delete"
    ANONYMIZE = "anonymize"
    GDPR_DELETE = "gdpr_delete"
    BACKUP_DELETE = "backup_delete"

class ComplianceReason(enum.Enum):
    GDPR_ARTICLE_17 = "gdpr_article_17"  # Right to erasure
    CCPA_SECTION_1798_105 = "ccpa_section_1798_105"  # Right to delete
    DATA_RETENTION_POLICY = "data_retention_policy"
    USER_REQUEST = "user_request"
    SYSTEM_CLEANUP = "system_cleanup"

class AuditLog(SQLModel, table=True):
    """
    Comprehensive audit log for GDPR/CCPA compliance
    - Tracks all data operations including deletions
    - Immutable record for compliance reporting
    - Separate from user data for legal requirements
    """
    id: Optional[str] = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    
    # Audit Information
    action: AuditAction = Field(description="Type of action performed")
    table_name: str = Field(max_length=100, description="Table that was affected")
    record_id: str = Field(max_length=100, description="ID of the affected record")
    
    # User and System Information
    user_id: Optional[str] = Field(default=None, description="User who performed the action")
    affected_user_id: Optional[str] = Field(default=None, description="User whose data was affected")
    system_user: Optional[str] = Field(default=None, description="System process or admin user")
    
    # Compliance Information
    compliance_reason: Optional[ComplianceReason] = Field(default=None)
    legal_basis: Optional[str] = Field(max_length=500, default=None)
    retention_period_days: Optional[int] = Field(default=None)
    
    # Data Information (anonymized for compliance)
    data_summary: Optional[str] = Field(default=None, description="Summary of affected data (anonymized)")
    data_categories: Optional[str] = Field(default=None, description="JSON list of data categories")
    original_data_hash: Optional[str] = Field(max_length=256, default=None, description="Hash of original data for integrity")
    
    # Deletion Specific
    deletion_method: Optional[str] = Field(max_length=100, default=None, description="Method used for deletion")
    backup_status: Optional[str] = Field(max_length=100, default=None, description="Status of backup data")
    scheduled_backup_deletion: Optional[datetime] = Field(default=None, description="When backup data should be deleted")
    
    # Timestamps
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc).replace(tzinfo=None))
    completed_at: Optional[datetime] = Field(default=None)
    
    # Compliance Tracking
    gdpr_compliant: bool = Field(default=True)
    ccpa_compliant: bool = Field(default=True)
    audit_trail_complete: bool = Field(default=True)
    
    # Metadata
    ip_address: Optional[str] = Field(max_length=45, default=None)
    user_agent: Optional[str] = Field(max_length=500, default=None)
    request_id: Optional[str] = Field(max_length=100, default=None)
    
    def set_data_categories(self, categories: List[str]):
        """Set data categories as JSON string"""
        self.data_categories = json.dumps(categories)
    
    def get_data_categories(self) -> List[str]:
        """Get data categories as list"""
        if self.data_categories:
            return json.loads(self.data_categories)
        return []

class DataRetentionPolicy(SQLModel, table=True):
    """
    Define retention policies for different types of data
    """
    id: str | None = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    
    data_category: str = Field(max_length=100, unique=True, description="Category of data")
    retention_period_days: int = Field(description="How long to retain in primary storage")
    backup_retention_days: int = Field(description="How long to retain in backups")
    legal_basis: str = Field(max_length=500, description="Legal reason for retention")
    
    # Deletion Behavior
    soft_delete: bool = Field(default=True, description="Use soft deletion initially")
    anonymize_after_days: Optional[int] = Field(default=None, description="Anonymize after X days")
    hard_delete_after_days: Optional[int] = Field(default=None, description="Hard delete after X days")
    
    # Compliance
    gdpr_compliant: bool = Field(default=True)
    ccpa_compliant: bool = Field(default=True)
    
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc).replace(tzinfo=None))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc).replace(tzinfo=None))

class BackupSchedule(SQLModel, table=True):
    """
    Track backup schedules and deletion requirements
    """
    id: str | None = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    
    backup_type: str = Field(max_length=50, description="Type of backup (daily, weekly, disaster)")
    user_id: str = Field(description="User whose data is in backup")
    deletion_request_id: str = Field(description="Reference to original deletion request")
    
    # Backup Information
    backup_created: datetime = Field(description="When backup was created")
    backup_location: str = Field(max_length=500, description="Where backup is stored")
    backup_encrypted: bool = Field(default=True)
    
    # Deletion Schedule
    scheduled_deletion: datetime = Field(description="When backup should be deleted")
    deletion_completed: Optional[datetime] = Field(default=None)
    deletion_verified: bool = Field(default=False)
    
    # Compliance
    compliance_checked: bool = Field(default=False)
    legal_hold: bool = Field(default=False, description="If backup is under legal hold")
    
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc).replace(tzinfo=None))
