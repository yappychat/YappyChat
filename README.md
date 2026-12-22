# YappyChat changelog

YappyChat is a moderation-first Twitch chat client for Windows. This file lists the main changes in recent versions. Downloads are on the Releases page and https://yappy.chat.

<!-- release notes: written by tools/sync-site.js from renderer/releases.js -->
## New in 1.0.2

- **See what a channel is streaming.** Rest on a tab to see the stream's title, game, viewers and time live without opening it. It checks with Twitch each time, so a new title shows even while they're offline.
- **Steadier chat at every window size.** Chat no longer flickers or jumps when you resize the window, and text stays sharp at 125% and 150% Windows scaling.
- **Choose which red dots you see.** Settings > Notifications has a switch for each one: the Live button, every tab on the activity rail, and channel tabs. Everything is still listed in its own tab.
- **Better for chats you only watch.** Mod tools and counts step aside in chats you don't moderate, and you can make a clip from the chat header while the channel is live.
- **See who added a 7TV emote.** Rest on a 7TV emote in chat to see who added it to the channel and when, as well as who made it.
- **Privacy.** Anyone can opt out of having their chat saved at yappy.chat/opt-out, chat logs are kept for a year at most, usage statistics are no longer linked to your Twitch account, and shared mod notes have been removed.
- **Also in this version.** Deleted messages stay visible in grey italics in every chat, the Live button lists everyone you follow who is live now, and highlighted messages have the right label.

Earlier versions: https://yappy.chat/changelog
<!-- /release notes -->

## Installer size
The Windows installer is about 70 to 85 MB, mostly the Chromium engine that Electron includes.

## Known limits
- Polls, predictions, raids, ads, markers and the title and game editor only work through Twitch's API for the channel owner.
- YappyChat is unofficial and not affiliated with Twitch.
