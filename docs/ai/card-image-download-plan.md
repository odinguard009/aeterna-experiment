# Card pictures in our own repository: download plan

Status (2026-12-25, owner: pictures before the server): **steps 1-4 running** with `tools/card_images.mjs`; the trial set BS76 (116 cards, 81 other versions) is done and a contact sheet of 60 of them was looked at. The files are on the owner's laptop outside this repository (`CARD_IMAGES=<folder>`). Nothing is uploaded.

Changes to the plan below, decided while doing it:
- **Main pictures come from the official card site** (complete, 675 px, the pictures the game shows today); the wiki file server only fills the known gaps and gives the other versions. The wiki pages themselves now refuse automatic access.
- **Host: two free Cloudflare Pages sites** instead of a GitHub repository: one for the 15,947 main pictures (15,661 cards and 286 Rebirth backs), one for the 9,025 other versions. The free limit is 20,000 files a site. Each can be deleted on its own.
- **The game is prepared:** `functions/_card-files.js` tries the addresses in `data/card-image-host.json` first and the original source after that. Both addresses are empty until the upload; clearing them again is the way back. Other versions go through the same route, so the page no longer asks the wiki directly when it has a server.
- Originals are kept (about 4 GB), so a new size never needs a second download.
It adds to `docs/reports/card-image-plan.md` (how pictures reach the game today: a proxy to the official card site, nothing stored by us).

## What was measured (2026-12-24)

| Question | Result |
|---|---|
| Cards in our data | 15,548 |
| Files on the Fandom wiki (`list=allimages`) | 41,957 |
| Cards whose wiki file is found by our `image` field | 6,319 |
| ... found as `<card-id>.png/.jpg` | 6,455 more |
| ... found by the name when spaces and punctuation are ignored | 444 more |
| **Cards with no wiki picture found yet** | **2,330** (15%; most in BS45-BS51, BS03, BS04, CB08) |
| Other versions of a card (`data/index/art-variants.json`) | 9,025 pictures for 5,493 cards, all of them exist on the wiki |
| Main pictures under 400 px wide on the wiki | at least 473 |
| Official card site, 60 random cards | 60 of 60 present, 675 px wide, 107 KB on average |

So the wiki alone cannot give every card. The wiki is the first source, as the owner asked; the official site fills the 2,330 gaps and replaces wiki pictures that are too small.

## English pictures from the owner's laptop (added 2026-12-24)

The owner has a folder of card pictures with the text translated into English and wants them in the Library as one more picture to choose. The folder was only read, nothing in it was changed; its path is not written here because this repository is public.

| Question | Result |
|---|---|
| Picture files | 19,495 (PNG and JPG, 17 saga folders); the whole folder is 6.3 GB with sounds and module files |
| Size of a picture | 395 of 400 sampled files are about 350 px wide, 5 about 300 px |
| Card found from the file name alone | 17,047 |
| Card found from the folder's own list (set + name) | 1,032 more |
| **Still open** | **1,416** (7%): spelling differs ("Tha Ganryujima Island"), or the list gives no set number ("Revival", "Tournament Prizes") |
| **Cards with at least one English picture** | **14,474 of 15,548** (93%); 2,585 cards have two or more |
| Largest gaps | 26RBS03 (113 cards) and BS77 (76): newer than the folder |
| Look at 17 pictures, one per saga | all have English card text, right card each time; one still had its Japanese name |

These are matches by name and list. Apart from the 17 pictures nobody has compared picture and card yet.

The messy names are no blocker: every saga folder has a `buildFile.xml` (it is a VASSAL module) that lists each picture with its set, colour, type and card name. Our own `image` field already uses the same names.

Steps, before the wiki download because no download is needed:
1. **Match list** (no copy yet): every file with its card id, version and the way it was matched. File name and `buildFile.xml` must agree; when they do not, the file goes on the review list.
2. **Review list** for the 1,416 open files and all conflicts: spelling help from the wiki names, then by eye on contact sheets (picture beside the card name and number). A file that stays unclear is left out and listed, never guessed.
3. **Copy and rename** into the new image folder; the owner's originals stay untouched. Names: `<SET>/<card-id>_en.webp`, further versions `_en2`, `_en3`. The label (Secret, Parallel, Revival, reprint set) goes into the manifest. Files marked "dummy" are left out when a real one exists.
4. **Format:** WebP at the original width (never enlarged). The text is small, so quality 80 is compared with 75 on 20 pictures first. By the measurement below about 45-55 KB each, so roughly 0.9 to 1 GB in all.
5. **Check:** contact sheet of 200 random pictures against name and number; no picture used for two different cards.
6. **Game:** a choice "English" in the picture list of each card (it already exists for other versions) and one setting "Prefer English pictures". The Deck Builder's look stays as it is. Without an English picture the normal one is shown.

Points to know:
- The module's list names its translators and editors. Before anything is made public they should be asked and credited; until then the pictures can be used from the laptop through the existing image import.
- The text on a picture can be older than the game's own text. The game follows its card data, never the picture.

## Format and size

WebP, 430 px wide, quality 75. Sample of 40 main pictures and 25 other versions, re-encoded with Chrome:

| Setting | Average per picture | All 24,573 pictures |
|---|---|---|
| wiki original | 255-290 KB | about 6.3 GB |
| 640 px, q70 | 106-114 KB | about 2.6 GB |
| 480 px, q70 | 70 KB | about 1.6 GB |
| **430 px, q75** | **63 KB** | **about 1.5 GB** |
| 360 px, q70 | 46 KB | about 1.1 GB |

Why 430: in a side-by-side check of one card the rules text was still clear at 430 and the small furigana began to blur at 360. A picture that is smaller than 430 px is never enlarged.
AVIF would be smaller, but no AVIF encoder is available on this PC (npm and pip are blocked) and it decodes more slowly on old phones. A picture is encoded once, always from the original, never from an already reduced copy.

## Names

| Kind | File | Example |
|---|---|---|
| Main picture | `<SET>/<card-id>.webp` | `BS76/BS76-001.webp` |
| Other versions | `<SET>/<card-id>_v<N>.webp`, N = place in `data/index/art-variants.json` | `BS50/BS50-X12_v2.webp` |
| Back of a Rebirth card | `<SET>/<card-id>B.webp` (the name the game already uses) | |

One folder per set: GitHub allows at most 3,000 files in one folder. The card id is the only key; the wiki name never appears in a file name.
A manifest file has one line per file: card id, version, label ("Secret Rare", "Full Art by ..."), source address, source SHA-1, width, height, bytes. The number N of a version never changes once given: new versions are added at the end.

## Steps

1. **Tool** (new, card_images.py in tools/) with `list`, `get`, `check`. Resolves each card in this order: `image` field, `<card-id>.png/.jpg`, name without punctuation, the picture on the card's own wiki page, official site. Encoding goes through the Chrome that the tests already use, so nothing is installed.
2. **List only.** Write the manifest without downloading. Stop if two different cards point to one file and are not a reprint of each other (112 files are shared now; each must be explained).
3. **Trial with one set** (BS76, 116 cards and 81 other versions): download, build a contact sheet with the card id under each picture, and look at it.
4. **Full run**, saved to `card-images/` on the laptop (in `.gitignore`). One request at a time, at most 3 per second: 2.3 hours at the very least for 24,573 pictures (not measured on a long run). It continues where it stopped, writes to a temporary name first, checks the wiki SHA-1, and tries a failed picture three times before it goes on the `missing` list.
5. **Check** (`check`): every card has a main picture or is on the missing list; every file opens, is portrait, at most 430 px wide; no two different cards have the same content; file names, manifest and card data agree in both directions. Then a look at 200 random pictures, card number on the picture against the file name.
6. **Upload trial**, only after the owner's go-ahead (see Risks): a **separate** repository `aeterna-card-images`, first one set, then pushes under 500 MB each (GitHub refuses a push over 2 GB).
7. **Game**: `functions/assets/card-images/[file].js` tries our repository first and keeps the official site as a fallback. The game's own address does not change, so a card without a file still shows as today, and going back is one line.

## Why a separate repository

- 1.5 GB would make every clone, every CI run and every release of the game slow.
- If the pictures must go, deleting one repository is enough. Pictures in the game's history would stay in every old commit.
- GitHub Pages allows 1 GB per site and 100 GB of traffic a month; Cloudflare Pages (free) allows 20,000 files per site. 24,573 pictures fit neither, so the existing Function reads them from the repository and caches them.

## Risks

- **Copyright.** The art belongs to its owners (Bandai and the artists). The wiki does not own it either and cannot license it. A public repository with all pictures is a copy we distribute ourselves, which is a bigger step than today's proxy. GitHub removes content after a DMCA notice and can close an account after repeated ones. "Aegis Digi does it" is not permission.
- **Public is hard to undo.** Forks and caches can keep a copy after we delete ours.
- **Safest order:** steps 1-5 stay on the laptop. Step 6 can start as a private repository, which is enough to test size, names and the game's loading.
- The wiki may change or block us: the source SHA-1 in the manifest shows changes, and the run stops at the first "too many requests" answer.

## Done means

Every one of the 15,548 cards has a main picture or a line on the missing list with a reason; all 9,025 other versions are saved or listed; `check` passes twice in a row; the owner has seen the contact sheet of the trial set.
