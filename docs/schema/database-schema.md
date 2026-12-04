# Database Schema - Detailed Reference

## Overview

SportHub uses a **hierarchical sort key pattern** with AWS DynamoDB, optimized for efficient querying without table scans. The schema separates data into two main tables (Users, Events) plus a reference database for user identity.

## Design Principles

1. **Hierarchical Sort Keys** - Composite sort keys enable efficient filtering (e.g., `Participation:1234v6`)
2. **Embedded Data** - Denormalize frequently accessed data to eliminate N+1 queries
3. **GSI for Rankings** - Global Secondary Indexes for leaderboard queries
4. **Reference DB Pattern** - Separate user identity from application data
5. **No Table Scans** - All queries use composite keys or GSI lookups

## Users Table

### Table Configuration

**Table Name**: `users-dev` (production: `users-prod`)
**Primary Key**:
- Partition Key: `userId` (String) - Format: `SportHubID:{id}`
- Sort Key: `sortKey` (String) - Hierarchical format

**Global Secondary Indexes**:
1. **userSubType-index**
   - Partition Key: `primarySubType` (String) - e.g., "athlete", "judge"
   - Sort Key: `totalPoints` (Number) - For leaderboard sorting

2. **discipline-rankings-index**
   - Partition Key: `discipline` (String) - e.g., "5" (Freestyle Highline)
   - Sort Key: `gsiSortKey` (String) - Format: `{paddedPoints}#{userId}`

### Record Types

The Users table uses `sortKey` to distinguish between three record types:

#### 1. Profile Record (sortKey = "Profile")

**Purpose**: Main user profile with aggregated statistics and RBAC data

**Fields**:
```typescript
{
  // Primary Keys
  userId: string                    // "SportHubID:12345"
  sortKey: "Profile"

  // Identity Linkage
  isaUsersId?: string               // Link to isa-users reference DB (e.g., "ISA_FBE8B254")
  athleteSlug?: string              // Slug from ISA-Rankings (e.g., "john-doe")

  // Identity Data (LOCAL DEV ONLY - should come from reference DB in production)
  name?: string
  email?: string

  // RBAC Fields
  role: "admin" | "athlete" | "judge" | "organizer"
  permissions?: string[]
  roleAssignedAt?: string
  roleAssignedBy?: string
  userSubTypes: UserSubType[]       // Can be multiple (e.g., ["athlete", "judge"])
  primarySubType: UserSubType       // For userSubType-index GSI

  // Profile Metadata
  profileUrl?: string
  thumbnailUrl?: string
  links?: string[]                  // Freeform URLs (social, streams, etc); platform is
                                     // auto-detected at render time via react-social-icons.
                                     // Seeded from infoUrl during migration.
  createdAt: number                 // Unix timestamp
  lastProfileUpdate?: number
  profileCompleted?: boolean

  // Aggregated Stats (calculated from participations)
  totalPoints: number               // For userSubType-index GSI (sort key)
  contestCount: number

  // Judge/Organizer Stats
  totalContestsJudged?: number
  totalEventsOrganized?: number
}
```

**Example**:
```json
{
  "userId": "SportHubID:12345",
  "sortKey": "Profile",
  "isaUsersId": "ISA_FBE8B254",
  "role": "athlete",
  "primarySubType": "athlete",
  "userSubTypes": ["athlete"],
  "totalPoints": 1250,
  "contestCount": 15,
  "createdAt": 1705320000,
  "profileCompleted": true
}
```

#### 2. Participation Record (sortKey = "Participation:{contestId}")

**Purpose**: Record of athlete's participation in a specific contest

**Fields**:
```typescript
{
  // Primary Keys
  userId: string                    // "SportHubID:12345"
  sortKey: string                   // "Participation:c5f8a2"

  // Contest Reference
  eventId: string
  contestId: string
  discipline: string

  // Participation Data
  place: number
  points: string

  // Contest Metadata (denormalized for easy access)
  contestDate: string
  contestName: string
}
```

**Example**:
```json
{
  "userId": "SportHubID:12345",
  "sortKey": "Participation:c5f8a2",
  "eventId": "Event:a3637f",
  "contestId": "c5f8a2",
  "discipline": "12",
  "place": 1,
  "points": "100",
  "contestDate": "2024-06-05",
  "contestName": "Men's Open Final"
}
```

## Events Table

### Table Configuration

**Table Name**: `events-dev` (production: `events-prod`)
**Primary Key**:
- Partition Key: `eventId` (String) - Format: `Event:{id}`
- Sort Key: `sortKey` (String) - "Metadata" or "Contest:{discipline}:{contestId}"

**Global Secondary Indexes**:
1. **contestId-index**
   - Partition Key: `contestId` (String)
   - Purpose: Direct contest lookup without knowing eventId

2. **date-discipline-index**
   - Partition Key: `discipline` (String)
   - Sort Key: `dateSortKey` (String) - Format: `{contestDate}#{eventId}`
   - Purpose: Query contests by discipline and date range

### Record Types

#### 1. Event Metadata Record (sortKey = "Metadata")

**Purpose**: Event-level information

**Fields**:
```typescript
{
  // Primary Keys
  eventId: string                   // "Event:a3637f"
  sortKey: "Metadata"

  // Event Info
  eventName: string
  startDate: string                 // ISO date
  endDate: string
  location: string
  country: string
  contestCount: number

  // Metadata
  type?: "competition" | "clinic" | "meetup"
  profileUrl?: string
  thumbnailUrl?: string
  createdAt?: number

  // Organizers (optional)
  organizers?: EventOrganizer[]
}
```

**Example**:
```json
{
  "eventId": "Event:a3637f",
  "sortKey": "Metadata",
  "eventName": "World Slackline Games 2024",
  "startDate": "2024-06-01",
  "endDate": "2024-06-07",
  "location": "El Salvador",
  "country": "El Salvador",
  "contestCount": 8,
  "type": "competition",
  "createdAt": 1705320000
}
```

#### 2. Contest Record (sortKey = "Contest:{discipline}:{contestId}")

**Purpose**: Individual contest with embedded participant data

**Fields**:
```typescript
{
  // Primary Keys
  eventId: string                   // "Event:a3637f"
  sortKey: string                   // "Contest:12:c5f8a2"

  // Contest Identification
  contestId: string                 // For contestId-index GSI
  discipline: string                // For date-discipline-index GSI

  // Contest Info
  contestName: string
  contestDate: string               // ISO date
  dateSortKey: string               // For date-discipline-index GSI: contestDate#eventId

  // Location
  country: string
  city?: string

  // Contest Metadata
  category?: number                 // 1-5 (local to masters)
  gender?: number                   // 0=all, 1=male, 2=female
  prize?: number

  // Media
  profileUrl?: string
  thumbnailUrl?: string
  infoUrl?: string

  // Participants (denormalized for efficient queries)
  athletes: ContestParticipant[]

  // Judges/Organizers (optional)
  judges?: ContestJudge[]
  organizers?: EventOrganizer[]

  // Metadata
  createdAt?: number
}
```

**Embedded Types**:

```typescript
// ContestParticipant
{
  userId: string                    // SportHubID
  isaUsersId?: string               // ISA_XXXXXXXX (optional)
  name: string
  place: string
  points: string
  thumbnailUrl?: string
}

// ContestJudge
{
  userId: string
  name: string
  role?: "head_judge" | "judge" | "assistant"
}

// EventOrganizer
{
  userId: string
  name: string
  role?: "organizer" | "co-organizer"
}
```

**Example**:
```json
{
  "eventId": "Event:a3637f",
  "sortKey": "Contest:12:c5f8a2",
  "contestId": "c5f8a2",
  "discipline": "12",
  "contestName": "Men's Open Final",
  "contestDate": "2024-06-05",
  "dateSortKey": "2024-06-05#Event:a3637f",
  "country": "El Salvador",
  "category": 5,
  "gender": 1,
  "prize": 10000,
  "athletes": [
    {
      "userId": "SportHubID:12345",
      "name": "John Doe",
      "place": "1",
      "points": "100"
    }
  ],
  "createdAt": 1705320000
}
```

**Discipline Enums**:
| Value | Name |
|-------|------|
| 0 | Overall |
| 1 | Trickline |
| 2 | Trickline Aerial |
| 3 | Trickline Jib & Static |
| 4 | Trickline Transfer |
| 5 | Freestyle Highline |
| 6 | Speed |
| 7 | Speedline Short |
| 8 | Speedline Highline |
| 9 | Endurance |
| 10 | Blind |
| 11 | Rigging |
| 12 | Freestyle |
| 13 | Walking |

**Contest Type Enums**: 0=World Championship, 1=World Cup, 2=Masters, 3=Grand Slam, 4=Open, 5=Challenge

## Records Table

World records, world firsts, their categories, an audit log per entry and the import review list.
Types: `lib/relational-types.ts` (records section). Data access: `lib/records-service.ts`.

### Table Configuration

- **Table name**: `sporthub-records` (`local-` prefix locally, `-dev` / `-prod` suffix on AWS)
- **Partition key**: `pk` (String)
- **Sort key**: `sortKey` (String)
- **GSIs**:
  - `statusKey-index`: `statusKey` = `"{kind}#{status}"` (e.g. `record#published`), sorted by `dateSortKey` = `"{date}#{entryId}"`
  - `category-index`: `categoryId`, sorted by `dateSortKey`

### Item Types

| pk | sortKey | Item |
|---|---|---|
| `RecordCategory` | `RecordCategory:{categoryId}` | Record category: name, description, group (Length / Endurance / Speed / Altitude / Trick / Other), unit, direction (higher / lower is better), status (active / unchallenged / archived), order |
| `FirstCategory` | `FirstCategory:{categoryId}` | First category (Trickline, Highline Freestyle, ...): name, termination rule, status, order |
| `Record:{entryId}` | `Metadata` | Record entry: category, value, gender, athletes, date, location, evidence links, status |
| `First:{entryId}` | `Metadata` | First entry: category, trick name, line details, gender, athletes, date, evidence links, status |
| `Record:{entryId}` / `First:{entryId}` | `Audit:{iso timestamp}:{suffix}` | Audit log of an entry (imported, edited, status changes) |
| `ImportIssue` | `ImportIssue:{kind}:{certId}:{reason}` | Sheet row an admin has to look at (no category, unparsed value, no user match, ...) |
| `RateLimit` | `Submit:{userId}:{yyyy-mm-dd}` | Claim submissions per user and day (caps the emails one account can trigger) |

The athlete profile also gets a pointer item in the users table: `userId` + `sortKey = "Record:{entryId}"` / `"First:{entryId}"`. The claimant gets `sortKey = "Claim:{kind}:{entryId}"`, so My Claims lists claims submitted for others without a scan.

### Design Decisions

- **Categories share one partition** each (`RecordCategory`, `FirstCategory`), so the whole list loads with one query. The lists are small (about 100 record categories).
- **One entry per performance.** A joint performance (tandem, group rigging) is one entry with several athletes. Co-holders, i.e. athletes reaching the same value separately, are separate entries.
- **Gender** of an entry is a `ContestGender` (`MEN_ONLY`, `WOMEN_ONLY`, `MIXED`), derived from its athletes; `MIXED` only for joint performances of men and women. Athletes keep `MEN` / `WOMEN`. Titles follow the gender only ("Men's World Record", ...).
- **Athletes are a snapshot** (name, gender, country, `userId`) taken on import, so a published entry keeps the values that applied at the time.
- **Values** are stored as a number in the category's unit (`amount`) or as coordinates, plus the original text (`original`, the sheet "Specs").
- **Current vs history** is a status: per category and gender the best published value is `published`, beaten ones are `historical`. Dates are stored as ISO `yyyy-mm-dd`.
- **Entry ids come from the sheet Cert IDs**, so re-running the import overwrites entries instead of duplicating them.
- **Claim lifecycle** is the entry status: draft → pending → changes_requested / published / rejected, and historical for beaten records. A decision lock (`decisionLockAt` / `decisionLockToken`) keeps two reviewers from deciding the same claim at once.

### Access Patterns

- All categories: `Query(pk = "RecordCategory")`
- Published / historical entries: `Query(statusKey-index, statusKey = "record#published")`
- Entries of a category: `Query(category-index, categoryId = ...)`
- Entry with its audit log: `Query(pk = "Record:{entryId}")`

## Reference Database (isa-users)

### Table Configuration

**Table Name**: `isa-users`
**Region**: eu-central-1 (separate from main app)
**Primary Key**:
- Partition Key: `PK` (String) - Format: `user:{userId}`
- Sort Key: `SK_GSI` (String) - "userDetails"

**Global Secondary Index**:
- **GSI**: Inverted index for email lookup
  - Partition Key: `SK_GSI` (String) - "userDetails"
  - Sort Key: `GSI_SK` (String) - Format: `email:{email}`

### Record Structure

**Purpose**: Centralized user identity storage

**Fields**:
```typescript
{
  // Primary Keys
  PK: string                        // "user:ISA_FBE8B254"
  SK_GSI: "userDetails"
  GSI_SK: string                    // "email:user@example.com"

  // Cognito Integration
  cognitoSub: string                // Cognito UUID
  cognitoUsername?: string          // Usually same as cognitoSub

  // Identity Data
  name: string
  surname?: string
  phoneNumber?: string
  gender?: string
  country?: string
  city?: string
  birthDate?: string                // ISO date

  // Metadata
  createdDateTime: string           // ISO timestamp
}
```

**Example**:
```json
{
  "PK": "user:ISA_FBE8B254",
  "SK_GSI": "userDetails",
  "GSI_SK": "email:john.doe@example.com",
  "cognitoSub": "uuid-from-cognito-123",
  "name": "John",
  "surname": "Doe",
  "country": "USA",
  "createdDateTime": "2024-01-10T10:30:00Z"
}
```

## Access Patterns

### Users Table Queries

1. **Get user profile** (~10ms)
   ```typescript
   GetItem({ userId: "SportHubID:12345", sortKey: "Profile" })
   ```

## Performance Considerations

### Batch Operations
- **BatchGetItem**: 10x faster than sequential queries
- Supports up to 100 items per request
- Auto-chunked in service layer

### Projection Expressions
- Reduce data transfer by ~70%
- Only fetch needed fields

### Caching
- Profile data: 5-minute TTL
- Rankings: 2-minute TTL
- Contest data: 10-minute TTL

## Type Definitions

All schema types are defined in `sport-hub/src/lib/relational-types.ts`:
- `UserProfileRecord`
- `AthleteRankingRecord`
- `AthleteParticipationRecord`
- `EventMetadataRecord`
- `ContestRecord`
- `ReferenceUserIdentity`
