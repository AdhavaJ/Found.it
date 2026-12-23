# FoundIt Mobile

An Expo and TypeScript iOS client for the FoundIt campus lost-and-found board. The current implementation supports live public listings, search and category/status filters, item details, native sharing, refresh, loading and error states, and a locally saved photo draft.

## Requirements

Use Node.js with npm, Xcode and an installed iOS Simulator runtime on macOS. For native builds, install CocoaPods with `brew install cocoapods`.

## Quick iteration

1. From this directory run `npm ci`.
2. Copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_URL` to the existing API base URL if needed.
3. Run `npm start` and scan the QR code using Expo Go or press `i` for the simulator.
4. Run `npm run typecheck` to check TypeScript.

## Xcode

1. Install dependencies with `npm ci`.
2. Run `npx expo prebuild --platform ios` to generate or update the native project. This installs pods when CocoaPods is available. If needed, run `cd ios && pod install && cd ..`.
3. Open `ios/FoundIt.xcworkspace` in Xcode.
4. Select the FoundIt scheme and an iOS Simulator, then press Run. A development build needs Metro running with `npm start`.
5. For a physical device, select your Apple development team in Signing & Capabilities and use a unique bundle identifier.

## Architecture

`src/theme.ts` holds the shared visual tokens. `src/api.ts` configures the public API client and item types. `src/App.tsx` contains navigation and the public feed and detail screens. The native Xcode project lives in `ios/`.

### Firebase migration status

The feed and item details can read from Cloud Firestore when a Firebase project is configured. Copy `.env.example` to `.env` and fill in the Firebase web-app configuration values from your project. Set `EXPO_PUBLIC_USE_FIREBASE=true` when the database is ready. Restart Expo after changing them. The default continues to use the existing API.

The Firestore adapter reads the `items` collection. Each document uses `title`, `description`, `category`, `status`, `location`, `date` (a timestamp or date string), and optional `imageUrl` and `postedBy` fields. `postedBy` contains `name` and `_id`. The adapter currently reads and filters the collection locally.

The default app now supplies a Firebase Authentication integration for registration, login, logout, and session restoration in `src/accountIntegration.ts`. Firebase session state is observed on launch and profiles are stored in the `profiles/{uid}` Firestore document.

Post and profile data operations, photo upload, and management screens are connected to the account state. Publishing and My Posts require `EXPO_PUBLIC_USE_FIREBASE=true` plus a provisioned Firestore database. The Firebase feed and live account writes have not been tested against a database until the project owner supplies configuration and creates the required services.

### Owner setup

1. Open the [Found-it project](https://console.firebase.google.com/project/found-it-d3e06/overview). Select the intended project and arrange a Cloud Firestore database in your chosen location. The location is a project decision. Arrange the required account provider and data access controls before using the app with real users.
2. Review the Firebase Storage availability and billing requirements for your project before deciding whether to enable photo storage. No billing or cloud services were enabled by this project update.
3. Copy `.env.example` to `.env` if it does not already exist. Populate the `EXPO_PUBLIC_FIREBASE_*` values with the public JavaScript SDK configuration for your project. Do not add service-account files or other private credentials. `.env` is ignored by Git.
4. Once the database is ready, set `EXPO_PUBLIC_USE_FIREBASE=true` in `.env`. Restart Metro with `npm start`. Leave it `false` to keep using the existing API.
5. Firebase Authentication must have Email/Password enabled. The app will display setup errors for incomplete Firebase configuration, and it will not connect to a live service without the public web-app values.
6. On a non-production Firebase project, manually verify registration, sign-in, restart/session restoration, photo publication and display, My Posts edits/resolution/deletion, profile editing, and sign-out on the simulator. These live checks have not been performed here because this environment does not contain Firebase configuration or database credentials.
7. The repository includes `firestore.rules` and `storage.rules` templates. An administrator must review and publish them in the Firebase Console; the app does not deploy or change Firebase Console configuration.
8. Photo uploads remain blocked unless Firebase Storage is enabled and `EXPO_PUBLIC_FIREBASE_STORAGE_ENABLED=true` is set. Leave it `false` on Spark; the app preserves drafts and reports Storage as unavailable.

## Current limitations

The default build saves one local draft and an optional photo on the device. Publishing requires the account integration and a ready Firebase project. The public API returns a complete list, so the feed progressively renders received results locally. Server-side pagination would require a backend change. The existing backend and frontend have been left untouched.

The checked-in Podfile adjusts the Expo Constants build phase for project paths containing spaces. Keep this adjustment if regenerating the native project with `expo prebuild --clean`.

To build a self-contained simulator app from the command line, use

```sh
xcodebuild -workspace ios/FoundIt.xcworkspace -scheme FoundIt -configuration Release -sdk iphonesimulator -destination 'platform=iOS Simulator,id=YOUR_SIMULATOR_UDID' -derivedDataPath /tmp/foundit-derived CODE_SIGNING_ALLOWED=NO build
```

List available devices with `xcrun simctl list devices available`.

## Verification

The simulator workspace build succeeded previously. The updated iOS JavaScript bundle and `npm run typecheck` passed. The app launched on an iPhone 17 Pro simulator and displayed the existing public feed. See [the earlier simulator screenshot](docs/simulator-home.png). Firebase account/session code is implemented and typechecked, but live registration and posting remain unverified until Firebase configuration and Firestore/Storage services are provisioned.

### Audit status

- Authentication registration, login, logout, session restoration, and Firebase error mapping are implemented in `src/accountIntegration.ts`.
- React Native Auth persistence uses Firebase Auth initialization with AsyncStorage when the React Native persistence export is available.
- The public Home/Browse feed can switch from the existing REST API to Firestore via `EXPO_PUBLIC_USE_FIREBASE=true`.
- Profiles are keyed by `profiles/{uid}` and post ownership is checked against `postedBy._id`.
- Photo publishing uses Firebase Storage when `EXPO_PUBLIC_FIREBASE_STORAGE_ENABLED=true`; otherwise it compresses to a small JPEG data URI and stores it on the item document.
- `firestore.rules` permits public item reads and UID-owned item/profile writes.
- `storage.rules` permits public image reads and UID-owned image writes under 5 MB.
- No `.env` or authenticated Firebase CLI session exists in this workspace. Live calls and rules deployment cannot be performed here.

The hand-managed iOS project includes a scene delegate for the iOS 27 SDK. A clean Expo prebuild may replace it. Preserve the scene manifest and AppDelegate changes when regenerating native files.

The iOS 27 launch fix creates the React Native window in a scene delegate. The iPhone 18 Pro simulator displayed Home and the Draft screen after the targeted Debug build. Photo selection and saving were not exercised manually. See [Expo's scene lifecycle guide](https://github.com/expo/fyi/blob/main/ios-scene-lifecycle.md).
