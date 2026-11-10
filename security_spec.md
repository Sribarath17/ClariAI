# Security Specification & Test Payloads for ClariAI

## 1. Data Invariants
- **Admin Isolation**: Only the authenticated, authorized administrator with email `sb9176478370@gmail.com` (and matching record in `/admins`) can read or write administrative collections (`/admins`, `/knowledge`, `/activity_logs`).
- **User Privacy**: Normal users can only read and write their own profile (`/users/{userId}` where `userId == request.auth.uid`). Users cannot alter their role to `admin`.
- **Knowledge Protection**: Knowledge items can only be created, edited, deleted, or toggled by an authorized admin. Public read access to active knowledge items is allowed for query grounding.
- **Audit Immutability**: Activity logs can only be created by an authenticated admin and cannot be edited or deleted once written.

## 2. The Dirty Dozen Payloads
1. **Ghost Field on User Profile**: Attempting to set `role: "admin"` as a normal user. (Must be rejected)
2. **Admin Spoofing by Unauthenticated User**: An unauthenticated request attempting to read `/admins/sb9176478370@gmail.com`. (Must be rejected)
3. **Admin Write by Normal User**: A normal user attempting to create or update `/admins/{id}`. (Must be rejected)
4. **Knowledge Write by Normal User**: A normal user attempting to write a new item into `/knowledge`. (Must be rejected)
5. **Activity Log Tampering**: Attempting to delete or update an existing record in `/activity_logs`. (Must be rejected)
6. **Malicious ID Injection**: An ID path exceeding 128 characters or containing illegal shell/special characters. (Must be rejected)
7. **Oversized Knowledge Content**: A knowledge item payload containing 5MB of string data to exhaust quotas. (Must be rejected)
8. **Email Spoofing without Verification**: A user with token email `sb9176478370@gmail.com` but unverified (`email_verified == false`). (Must be rejected)
9. **Cross-User Profile Read**: Normal user `user-123` attempting to read `/users/user-456`. (Must be rejected for non-admins)
10. **Cross-User Profile Overwrite**: Normal user `user-123` attempting to update `/users/user-456`. (Must be rejected)
11. **Blanket Query Scraping**: Attempting a collection group query or unbounded query without admin privileges. (Must be rejected)
12. **Negative / Broken Enum Status**: Writing status `hacked` instead of `active` or `inactive`. (Must be rejected)
