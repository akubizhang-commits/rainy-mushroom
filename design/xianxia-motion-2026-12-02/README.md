# 2026-12-02 crocodile-humanoid hit + death (v2)

The 12-01 crocodile-humanoid clip was rejected (padded reference, subject about 40% of the height, blurry after a 1.93x fit).
v2 uses reference asset_4SZW8NdPbWzXr1CFMost2D5m (subject about 66%), seed 202612021, P-Video 2 Pro 480p 5 s, 10 CU.

- Request and result: `crocodile-humanoid-hit-death-v2-request.json` (job_m6RBrGPusG9YjwwGMW1hMgA7, asset_gaPdvJx3oV2bcSpHXCMfZLU3).
- Windows (`export.py`, 0-based): hit 8,10,12 / 14,16 / 22,26,30; death 82,84,85 / 87,88,90 / 92,94,96,100,106. Frame 86 is a motion blur and is skipped.
- `export.py` adds `fadeLeft`: from 87 the snout touches the left edge and the claws the bottom edge, so death frames 3-10 fade 16 px at both edges.
- Fit scale: hit 1.22, death 0.99. Atlas repacked to 4096x3776, 103 frames, new frames in 320 cells.
- Caveat: in the lying pose the figure reads as a crocodile on all fours; the kilt mostly disappears, the belt stays.
- In-game check (`game-review/`, crocodile_boss at 1280x720 and 844x390): hit-000..007, static, death-000..010, then removed.
  The `hit-hit-000` shots still show the loading screen (first screenshot of the page); `hit-hit-003` onward show the game.
- Verified: focused tests 64 pass, `npm test` 2410 pass, normal-attack and skill-clip verifiers at both sizes, emission verifier.
