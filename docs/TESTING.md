# Testing Guide

## Automated tests (backend)

With the backend venv active, run:

```bash
cd backend
python -m pytest -v
```

The tests use an in-memory SQLite database, so your real data is never touched. They cover:

| Area | What is checked |
|---|---|
| Registration | invalid input rejected · duplicate email rejected (case-insensitive) · `role` in the request is ignored (always employee) · password stored as a bcrypt hash |
| Login | correct and wrong password · deactivated account blocked · token rejected after deactivation · missing or garbage token → 401 |
| Ownership | an employee cannot read, list or comment on another employee's ticket · agents see only assigned tickets · admin sees all |
| Permissions | employees cannot change status, priority or assignment · agents cannot assign · tickets cannot be assigned to employees · only admins can manage users · an admin cannot demote or deactivate themselves |
| Tickets | required fields validated · unique `HD-xxxx` numbers · default status Open · resolving requires a resolution note · employees can edit only while Open |
| History and comments | every status change and assignment is recorded · comments are linked to the correct ticket and author |
| Dashboard | counts match the database rows and are scoped per role · 30-day trend totals are correct |

## Manual checklist (browser)

Run `flask seed-demo` first. All demo accounts use the password `Password123`.

### Authentication
- [ ] Register with a bad email or a short password → field errors appear.
- [ ] Register with an existing email → "An account with this email already exists."
- [ ] Log in with a wrong password → "Invalid email or password."
- [ ] Log out → you return to the login page; pressing Back doesn't show private pages.
- [ ] In DevTools → Application → Local Storage, change `helpdesk_token` to garbage and refresh → you are sent to the login page.

### Employee (`employee@helpdesk.local`)
- [ ] The dashboard cards add up: Total = Open + In Progress + Resolved + Closed.
- [ ] Submitting Create Ticket empty shows 4 errors; a valid ticket opens its detail page with an `HD-` number.
- [ ] My Tickets: search, the status, priority and category filters, sort and Clear all work. Filters survive a page refresh.
- [ ] Add a comment → it appears immediately.
- [ ] Open `/tickets/2` (it belongs to employee2) → "Ticket not found".
- [ ] Open `/users` → "Access denied".

### Admin (`admin@helpdesk.local`)
- [ ] The support dashboard pie chart and recent tickets load.
- [ ] Assign Tickets: assign your new ticket to Sam Support → a toast appears and the ticket leaves the queue.
- [ ] Users: create an agent; change a role; deactivate a user (that user can no longer log in).
- [ ] Reports: all 4 charts show data, and the numbers match the cards.

### Agent (`agent@helpdesk.local`)
- [ ] Only assigned tickets are listed.
- [ ] Setting the status to Resolved without a note → error; with a note → success, and the history shows the change.
- [ ] Log in as the employee again → the ticket shows Resolved, the resolution note and the history.

### Responsive
- [ ] In DevTools device mode (e.g. iPhone 12): the hamburger menu opens and closes, tickets show as cards, and nothing scrolls sideways.
