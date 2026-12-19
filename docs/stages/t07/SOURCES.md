# 牌桌音效来源与授权

2026-12-13 核对发布页、下载件及 Kenney 包内声明。下列素材均标为 [Creative Commons Zero 1.0（CC0）](https://creativecommons.org/publicdomain/zero/1.0/)，允许剪辑、混合、商用及再分发，无强制署名要求。保留作者及来源便于追溯。项目其余代码与资源的原授权不变。

| 作者及授权依据 | 原件与用途 | 许可 |
| --- | --- | --- |
| Kenney Vleugels · [Casino Audio 1.1](https://opengameart.org/content/54-casino-sound-effects-cards-dice-chips) · [包内声明](Kenney-License.txt) | [压缩包](https://opengameart.org/sites/default/files/kenney_casino-audio.zip) 解压至 pack。Audio 目录下 card-slide 用于发牌，card-place 用于翻牌，card-shove 用于弃牌和滑动摩擦层，card-fan 用于理牌。chip-lay、chips-collide、chips-stack、chips-handle 用于筹码落桌、碰撞、堆叠及归集 | CC0 |
| BMacZero · [Playing Card Sounds](https://opengameart.org/content/playing-card-sounds) | [shuffle.wav](https://opengameart.org/sites/default/files/shuffle.wav) 与 [shuffleandbridge.wav](https://opengameart.org/sites/default/files/shuffleandbridge.wav) 洗牌 | CC0 |
| Joseph SARDIN · [Impatient finger tapping #2](https://bigsoundbank.com/impatient-finger-tapping-2-s1428.html) | [1428.mp3](https://bigsoundbank.com/UPLOAD/mp3/1428.mp3) 从指敲木桌录音取八个单击，配成四组双敲 | CC0 |
| Joseph SARDIN · [Apartment Closed Window](https://bigsoundbank.com/apartment-closed-window-s2387.html) | [2387.mp3](https://bigsoundbank.com/UPLOAD/mp3/2387.mp3) 取 24 至 40 秒，滤波后交叉淡化成 15 秒循环。以关窗室内底噪模拟安静包间 | CC0 |
| Daniel Tue · [Chip Raise](https://myfreesounds.com/sounds/studio-chip-raise) | [raise.flac](https://myfreesounds.com/api/sounds/studio-chip-raise/audio) 加注碰撞层 | CC0 |
| Daniel Tue · [Chip Drop](https://myfreesounds.com/sounds/studio-chip-drop) | [drop.flac](https://myfreesounds.com/api/sounds/studio-chip-drop/audio) 全下落桌尾声 | CC0 |
| Daniel Tue · [Chip Shuffle](https://myfreesounds.com/sounds/studio-chip-shuffle) | [shuffle.flac](https://myfreesounds.com/api/sounds/studio-chip-shuffle/audio) 全下与大底池推送 | CC0 |

按 [原件逐文件 SHA-256 清单](sources.sha256) 保存文件名，进入原件目录，可用 `shasum -a 256 -c /仓库路径/t07/sources.sha256` 核验。所有具体片段、切点、变速、叠放权重及增益见 [mix.py](../../../tools/t07/mix.py)。Kenney 按发布的拟音素材使用，未独立核实每个片段的录制方式。推筹码、结算使用多轨组合，未宣称为同一现场实录。

仅重新剪辑需要本地 NumPy 与 FFmpeg。在原件目录运行 `python3 /仓库路径/t07/mix.py`，会覆盖项目音频、切片索引和原件散列清单。正常构建与游玩不需要这些工具，也不会访问第三方素材站。
