# ZenChat roadmap

## Offline in three sections
- [x] Analyze architecture and preserve existing visual design, Cloud services and permissions
- [x] Account-scoped IndexedDB replicas, token-free media cache, restricted published navigation cache
- [x] Persistent text queue with stable IDs, authenticated replay and online/resume synchronization
- [x] Cached Momentos with expiry and offline call history, preventing offline calls
- [ ] Run cache, replay, account isolation and browser offline checks
- [ ] Verify cold offline opening on the published Android/iOS app — needs publication and physical devices

## Advanced message interactions
- [ ] Tap, double tap, swipe reply and long press/right-click without changing chat layout
- [ ] Floating reactions, contextual actions, reply navigation and delivery/read information
- [ ] Persist shared pins and synchronize message actions with participant-only updates
- [ ] Run gesture/permission regressions and verify the signed-in chat flow

## Call interface redesign
- [ ] Full-screen remote video, draggable local preview and translucent controls
- [ ] Premium audio/incoming screens, auto-hiding controls and safe-area/landscape support
- [ ] Verify presentation interactions and existing call regression tests without changing backend

## Google sign-in
- [x] Enable Google account selection from “Continuar com e-mail”, preserving email/password alternatives and existing profiles
- [x] Persistent Google session, safe sign-out and account switching
- [x] Verify mobile/desktop controls and automated Google/session tests
- [ ] Complete real Google sign-in and account switching — blocked: requires the user's Google confirmation in preview or the published app; localhost has no OAuth broker

## Current chat improvements
- [ ] Fixed chat header/composer with keyboard and safe-area support
- [ ] Open at newest messages; follow new messages only at bottom; jump-to-latest control
- [ ] Disable interface text selection and site zoom without breaking form editing
- [ ] List all accessible registered users in new conversation, with search

- [x] Auth, profile completion, 4-tab nav (installing as an app is optional; no install gate)
- [x] Private chats (text, media, voice, reactions, reply, forward, edit, delete, ticks, typing, online, archive, mute, block)
- [x] Momentos (24h, views once per user, viewer list for author, reactions, private reply)
- [x] Definições (profile, private info, password, privacy, notifications prefs, blocked, theme, storage, help, logout, delete account)
- [ ] Groups (create, photo, description, participants, admins, permissions, leave, delete)
- [ ] Contact discovery with explicit permission
- [x] Calls via LiveKit — incoming/outgoing calls, media controls, minimization and history implemented
- [ ] Push notifications via Firebase — blocked: needs Firebase connection from the user
- [ ] Offline support (published app only)

## Real voice and video calls
- [x] Secure call sessions and participant-only history/signaling
- [x] LiveKit audio/video, incoming calls, controls and minimization
- [x] Connection adaptation and recovery
- [x] Configure LiveKit service — credentials saved securely and authenticated connection verified
- [ ] Background push — requires Firebase connection; native APNs requires a native app
- [ ] Verify signed-in two-account calls — blocked: temporary test account was not authorized
- [ ] Verify two-device calls on Android and iPhone — blocked: physical devices are unavailable in the sandbox
