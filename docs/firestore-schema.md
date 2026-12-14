# Firestore Data Model

All user-owned records are linked to Firebase Authentication `uid`.

## Collections

### `users/{uid}`
- `uid`: `string`
- `name`: `string`
- `email`: `string`
- `education`: `string`
- `careerGoal`: `string`
- `skillLevel`: `string` (`beginner` | `intermediate` | `advanced`)
- `photoUrl`: `string | null`
- `createdAt`: `timestamp`
- `updatedAt`: `timestamp`

### `practice_sessions/{sessionId}`
- `sessionId`: `string`
- `userId`: `string` (Firebase Auth UID)
- `type`: `string` (`communication` | `pronunciation` | `grammar`)
- `question`: `string`
- `transcribedText`: `string`
- `audioStoragePath`: `string | null`
- `durationSeconds`: `number`
- `scores`:
  - `grammar`: `number`
  - `vocabulary`: `number`
  - `fluency`: `number`
  - `clarity`: `number`
  - `relevance`: `number`
  - `pronunciation`: `number | null`
- `feedback`: `map`
- `createdAt`: `timestamp`

### `progress/{userId}`
- `userId`: `string`
- `grammarScore`: `number`
- `fluencyScore`: `number`
- `vocabularyScore`: `number`
- `clarityScore`: `number`
- `overallScore`: `number`
- `completedSessions`: `number`
- `updatedAt`: `timestamp`

### `interview_sessions/{interviewId}`
- `interviewId`: `string`
- `userId`: `string`
- `category`: `string` (`technical` | `hr` | `general`)
- `questions`: `array<string>`
- `answers`: `array<map>`
- `feedback`: `map`
- `overallScore`: `number`
- `createdAt`: `timestamp`
