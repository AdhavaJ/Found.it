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

### Optional Firebase feed

The feed and item details can read from Cloud Firestore when a Firebase project is configured. Copy `.env.example` to `.env` and fill in the Firebase web-app configuration values from your project. Set `EXPO_PUBLIC_USE_FIREBASE=true` when the database is ready. Restart Expo after changing them. The default continues to use the existing API.

The Firestore adapter reads the `items` collection. Each document uses `title`, `description`, `category`, `status`, `location`, `date` (a timestamp or date string), and optional `imageUrl` and `postedBy` fields. `postedBy` contains `name` and `_id`. The adapter currently reads and filters the collection locally.

Post and profile data operations and reusable management screens are implemented. The screens and publishing callback still need to be connected to the account session and navigation. The Firebase feed and writes have not been tested against a live database.

## Current limitations

The Draft tab saves one local draft and an optional photo on the device. It does not publish or upload the photo. Account registration, login, posting, photo uploads and managing personal posts are not implemented. The public API returns a complete list, so the feed progressively renders received results locally. Server-side pagination would require a backend change. The existing backend and frontend have been left untouched.

The checked-in Podfile adjusts the Expo Constants build phase for project paths containing spaces. Keep this adjustment if regenerating the native project with `expo prebuild --clean`.

To build a self-contained simulator app from the command line, use

```sh
xcodebuild -workspace ios/FoundIt.xcworkspace -scheme FoundIt -configuration Release -sdk iphonesimulator -destination 'platform=iOS Simulator,id=YOUR_SIMULATOR_UDID' -derivedDataPath /tmp/foundit-derived CODE_SIGNING_ALLOWED=NO build
```

List available devices with `xcrun simctl list devices available`.

## Verification

The Release simulator workspace build succeeded on an iPhone 17 Pro simulator. The installed app launched and displayed live public listings. See [the simulator screenshot](docs/simulator-home.png). TypeScript passed with `npm run typecheck`. Account and posting workflows remain unverified because they are not implemented.

The hand-managed iOS project includes a scene delegate for the iOS 27 SDK. A clean Expo prebuild may replace it. Preserve the scene manifest and AppDelegate changes when regenerating native files.

The iOS 27 launch fix creates the React Native window in a scene delegate. The iPhone 18 Pro simulator displayed Home and the Draft screen after the targeted Debug build. Photo selection and saving were not exercised manually. See [Expo's scene lifecycle guide](https://github.com/expo/fyi/blob/main/ios-scene-lifecycle.md).
