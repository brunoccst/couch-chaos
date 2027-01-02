# How Couch Chaos works

Each feature, filmed with simulated players. The wide picture is the **shared screen** (a TV or monitor), and the narrow one beside it is a **phone**. A pink ring shows a tap or a click.

The games themselves are on [the games page](../games/README.md).

- [Play a round](#play-a-round)
- [Join a game](#join-a-game)
- [Come back after losing the connection](#come-back-after-losing-the-connection)
- [Download and remove games](#download-and-remove-games)
- [Choose a game](#choose-a-game)
- [Bot players](#bot-players)
- [Lobby settings and players](#lobby-settings-and-players)
- [The remote: the first player's phone](#the-remote-the-first-players-phone)
- [While a game runs](#while-a-game-runs)
- [Play with a controller or keys](#play-with-a-controller-or-keys)
- [A second screen](#a-second-screen)
- [Your own prompts](#your-own-prompts)
- [Update the app](#update-the-app)

## Play a round

Players join, read how to play, write an answer, vote, and see who won. This is Bad Answers Only; [the games page](../games/README.md) has the others.

<a href="https://brunoccst.github.io/couch-chaos/#play-a-round"><img src="../demos/play-a-round.webp" width="800" alt="One round, from joining to the winner: the shared screen beside a phone"></a>

▶ **[Watch it with sound](https://brunoccst.github.io/couch-chaos/#play-a-round)** (38 seconds, 1 MB)

## Join a game

Scan the QR code, type a name and tap **Join**. No app or account is needed. Each player gets a character. If the name is taken, the phone offers another.

<a href="https://brunoccst.github.io/couch-chaos/#join"><img src="../demos/join.webp" width="800" alt="Three phones join, the last one as Ben 2, and their characters appear on the shared screen"></a>

▶ **[Watch it with sound](https://brunoccst.github.io/couch-chaos/#join)** (14 seconds, 0.3 MB)

Sounds: ▶ [lobby music](../../packages/web/src/shared/audio/lobby.mp3?raw=true), and a pop for each seat: ▶ [1](../../packages/web/src/shared/audio/pop-1.mp3?raw=true) · [2](../../packages/web/src/shared/audio/pop-2.mp3?raw=true) · [3](../../packages/web/src/shared/audio/pop-3.mp3?raw=true) · [4](../../packages/web/src/shared/audio/pop-4.mp3?raw=true) · [5](../../packages/web/src/shared/audio/pop-5.mp3?raw=true) · [6](../../packages/web/src/shared/audio/pop-6.mp3?raw=true) · [7](../../packages/web/src/shared/audio/pop-7.mp3?raw=true) · [8](../../packages/web/src/shared/audio/pop-8.mp3?raw=true)

## Come back after losing the connection

If a phone locks, reloads or drops off the Wi-Fi, its character falls asleep and keeps the seat. Opening the page again brings the player back. A phone that has forgotten its player, or a different one, can type the same name and tap **That’s me**.

<a href="https://brunoccst.github.io/couch-chaos/#reconnect"><img src="../demos/reconnect.webp" width="800" alt="A phone locks and returns, then takes its seat back with That’s me"></a>

▶ **[Watch it with sound](https://brunoccst.github.io/couch-chaos/#reconnect)** (21 seconds, 0.5 MB)

## Download and remove games

A new install has no games. With internet, the card for choosing a game downloads one or **all** of them, and removes any you do not want, one at a time or with **Remove all**. Downloaded games are listed apart from those still to download, and the window stays still while games come and go. More in [Updates](../updates.md).

<a href="https://brunoccst.github.io/couch-chaos/#downloads"><img src="../demos/downloads.webp" width="800" alt="A new install downloads every game, removes one, removes all, downloads them again and chooses one"></a>

▶ **[Watch it with sound](https://brunoccst.github.io/couch-chaos/#downloads)** (74 seconds, 1.7 MB)

## Choose a game

Press the button beside **Selected game**, pick one and save.

<a href="https://brunoccst.github.io/couch-chaos/#choose-game"><img src="../demos/choose-game.webp" width="800" alt="The shared screen picks another game, and the first player’s phone follows"></a>

▶ **[Watch it with sound](https://brunoccst.github.io/couch-chaos/#choose-game)** (15 seconds, 0.5 MB)

## Filter the games

Above the games in **Choose a game** are words such as **Drawing**, **Talking** or **No typing**. Press one and only the games with it stay, downloaded or not. Press several and a game needs all of them. The number on each word says how many games it leaves, and a word that would leave none is off, so the list is never empty. If the chosen game is hidden, the line at the bottom still names it. Closing the window forgets the filter, and **Download all** and **Remove all** still mean every game. The first player's phone has the same words. How every game compares is in [The games](../games/README.md#all-games-compared).

<a href="https://brunoccst.github.io/couch-chaos/#filter-games"><img src="../demos/filter-games.webp" width="800" alt="The words above the games narrow them down, on the shared screen and then on the first player’s phone"></a>

▶ **[Watch it with sound](https://brunoccst.github.io/couch-chaos/#filter-games)** (25 seconds, 0.7 MB)

<img src="../demos/filter-drawing.webp" width="400" alt="Only the drawing game is left"> <img src="../demos/filter-talking-bluffing.webp" width="400" alt="The games with both talking and bluffing">

## Bot players

**Add bot** fills the next free seat, from the shared screen or from the first player's phone. A bot wears two antennas and its name starts with “Bot”. One person is enough to play: a game needs three players, so add at least two bots. **✕** removes one, and if a person joins a full game, the newest bot makes room.

Bots can play all eight games. With a downloaded game that is too old to know them, **Start** stays off and says so until you check for game updates.

<a href="https://brunoccst.github.io/couch-chaos/#bot-players"><img src="../demos/bot-players.webp" width="800" alt="One person adds bots and plays a round of Bad Answers Only with them"></a>

▶ **[Watch it with sound](https://brunoccst.github.io/couch-chaos/#bot-players)** (36 seconds, 1.1 MB)

|                                        I Saw Everything                                        |                                    Suspiciously True                                     |
| :--------------------------------------------------------------------------------------------: | :--------------------------------------------------------------------------------------: |
| <img src="media/bots-i-saw-everything.webp" width="400" alt="Bots answering about the parade"> | <img src="media/bots-suspiciously-true.webp" width="400" alt="The lies that bots wrote"> |

▶ **[Watch bots lie, with sound](https://brunoccst.github.io/couch-chaos/#bot-lies)**

## Lobby settings and players

**Settings** has the sound, the language of the shared screen and calmer animations. **Player settings** can remove someone or pass on the remote. The number of rounds is chosen beside **Start**. Each phone picks its own language: English, German or Brazilian Portuguese.

<a href="https://brunoccst.github.io/couch-chaos/#lobby-settings"><img src="../demos/lobby-settings.webp" width="800" alt="Changing rounds, animations and both languages, then passing on the remote and removing a player"></a>

▶ **[Watch it with sound](https://brunoccst.github.io/couch-chaos/#lobby-settings)** (22 seconds, 0.5 MB)

## The remote: the first player's phone

The first player to join can run the lobby and the game from their phone: choose, start, pause, mute, skip and end. They play like everyone else.

<a href="https://brunoccst.github.io/couch-chaos/#remote"><img src="../demos/remote.webp" width="800" alt="The first player’s phone starts, pauses, mutes and ends a game"></a>

▶ **[Watch it with sound](https://brunoccst.github.io/couch-chaos/#remote)** (22 seconds, 0.7 MB)

## While a game runs

The shared screen can pause, skip and, under **Settings**, end the game. Ending asks twice.

<a href="https://brunoccst.github.io/couch-chaos/#during-a-game"><img src="../demos/during-a-game.webp" width="800" alt="Pausing, resuming, skipping and ending a game on the shared screen"></a>

▶ **[Watch it with sound](https://brunoccst.github.io/couch-chaos/#during-a-game)** (17 seconds, 0.5 MB)

Sound: ▶ [page flip, as the introduction moves on](../../packages/web/src/shared/audio/page-flip.mp3?raw=true)

## Play with a controller or keys

A controller's direction pad and **A**, or the arrow keys and **Enter**, work the shared screen. The picture follows a controller.

<a href="https://brunoccst.github.io/couch-chaos/#controller"><img src="../demos/controller.webp" width="800" alt="A controller moves between buttons, changes the rounds, starts and pauses"></a>

▶ **[Watch it with sound](https://brunoccst.github.io/couch-chaos/#controller)** (23 seconds, 0.4 MB)

## A second screen

Another device can open the shared screen's address followed by `screen.html`. It only watches until the host allows it under **Player settings**.

<a href="https://brunoccst.github.io/couch-chaos/#second-screen"><img src="../demos/second-screen.webp" width="800" alt="The host, left, allows a second screen, right, to control the game"></a>

▶ **[Watch it with sound](https://brunoccst.github.io/couch-chaos/#second-screen)** (11 seconds, 0.3 MB)

## Your own prompts

In the Android app, **Import prompts** takes your own file. On a computer you edit `prompts.json` instead. See [Android](../android.md#change-the-prompts) and [Windows](../windows.md#change-the-prompts). Android's file picker is not shown here.

<a href="https://brunoccst.github.io/couch-chaos/#own-prompts"><img src="../demos/own-prompts.webp" width="800" alt="A prompt the host wrote appears in a round"></a>

▶ **[Watch it with sound](https://brunoccst.github.io/couch-chaos/#own-prompts)** (9 seconds, 0.3 MB)

<img src="media/import-prompts.png" width="640" alt="The Import prompts button on the game list">

## Update the app

A dot on **Settings** says that there is a newer app. It is installed only when you press the button, and only while nobody has joined. [More about updates](../updates.md).

<a href="https://brunoccst.github.io/couch-chaos/#app-update"><img src="../demos/app-update.webp" width="800" alt="Checking for an app update and starting it"></a>

▶ **[Watch it with sound](https://brunoccst.github.io/couch-chaos/#app-update)** (11 seconds, 0.2 MB)

## Making these videos

```powershell
npm run build
npm run showcase
```

It needs [ffmpeg](https://ffmpeg.org/). `npm run showcase -- demos` makes only the videos with sound. The downloads, the app update and the controller use stand-ins, so that no published release, Android device or controller is needed. The second screen is another browser on the same computer.

## Number stickers

Votes, points and how many players are done are shown on the shared screen as large round
stickers, so they can be read from the couch. Each game has its own colour.

<img src="media/number-stickers.webp" width="800" alt="The results of all eight games with their number stickers">
