// Security test runner specification verifying Dirty Dozen payloads against firestore.rules
// Run with Firebase Rules Unit Testing when emulator is active.
export const DIRTY_DOZEN_CASES = [
  { name: 'Identity Spoofing on Profile', collection: 'users_public', docId: 'userB', expected: 'PERMISSION_DENIED' },
  { name: 'Self-Granted Likes on Create', collection: 'users_public', docId: 'userA', expected: 'PERMISSION_DENIED' },
  { name: 'Shadow Ghost Field Update', collection: 'users_public', docId: 'userA', expected: 'PERMISSION_DENIED' },
  { name: 'Unverified Email Write', collection: 'users_public', docId: 'userX', expected: 'PERMISSION_DENIED' },
  { name: 'PII Snooping on users_private', collection: 'users_private', docId: 'userB', expected: 'PERMISSION_DENIED' },
  { name: 'Self-Like Exploit', collection: 'likes', docId: 'userA_userA', expected: 'PERMISSION_DENIED' },
  { name: 'Orphaned Like Without Batch Increment', collection: 'likes', docId: 'userA_userB', expected: 'PERMISSION_DENIED' },
  { name: 'Arbitrary Likes Inflation', collection: 'users_public', docId: 'userB', expected: 'PERMISSION_DENIED' },
  { name: 'Challenge Status Skip open->completed', collection: 'challenges', docId: 'chal1', expected: 'PERMISSION_DENIED' },
  { name: 'Terminal Challenge Tampering', collection: 'challenges', docId: 'chal1', expected: 'PERMISSION_DENIED' },
  { name: 'Oversized Document ID Poisoning', collection: 'challenges', docId: 'x'.repeat(200), expected: 'PERMISSION_DENIED' },
  { name: 'Client-Forged Timestamp', collection: 'challenges', docId: 'chal2', expected: 'PERMISSION_DENIED' },
  { name: 'Support Ticket UID Spoofing', collection: 'support_tickets', docId: 't1', expected: 'PERMISSION_DENIED' },
  { name: 'Support Ticket Status Resolved on Create', collection: 'support_tickets', docId: 't2', expected: 'PERMISSION_DENIED' },
  { name: 'Game Review Key Mismatch / Out of Range Rating', collection: 'game_reviews', docId: 'bad_review_id', expected: 'PERMISSION_DENIED' }
];
