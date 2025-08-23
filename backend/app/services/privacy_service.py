import hashlib
import hmac
import base64
import json
from datetime import datetime, timedelta
from typing import Dict, Any, Optional
from cryptography.fernet import Fernet
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
import os

class PrivacyService:
    def __init__(self):
        # In production, these should be stored securely in environment variables
        self.secret_key = os.getenv('ENCRYPTION_KEY', Fernet.generate_key())
        self.fernet = Fernet(self.secret_key)
        
    def encrypt_data(self, data: Dict[str, Any]) -> str:
        """Encrypt sensitive data before storage/transmission"""
        try:
            json_data = json.dumps(data)
            encrypted_data = self.fernet.encrypt(json_data.encode())
            return base64.urlsafe_b64encode(encrypted_data).decode()
        except Exception as e:
            print(f"Encryption error: {e}")
            return json.dumps(data)  # Fallback to plain JSON
            
    def decrypt_data(self, encrypted_data: str) -> Dict[str, Any]:
        """Decrypt sensitive data"""
        try:
            decoded_data = base64.urlsafe_b64decode(encrypted_data.encode())
            decrypted_data = self.fernet.decrypt(decoded_data)
            return json.loads(decrypted_data.decode())
        except Exception as e:
            print(f"Decryption error: {e}")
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
        """Generate GDPR-compliant data export"""
        return {
            'export_date': datetime.utcnow().isoformat(),
            'user_data': user_data,
            'data_categories': [
                'personal_information',
                'performance_records',
                'location_data',
                'audio_metadata'
            ],
            'retention_policy': 'Data retained for 7 years as required by law',
            'rights': [
                'right_to_access',
                'right_to_rectification',
                'right_to_erasure',
                'right_to_portability'
            ]
        }

# Global instance
privacy_service = PrivacyService()
