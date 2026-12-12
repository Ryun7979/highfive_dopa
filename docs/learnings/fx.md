# 演出と画面部品の学び

`LEARNINGS.md` から切り出した項目です（2026-12-12）。演出（カットイン・FEVER・ガチャ・ゴールデンワード・エフェクト）や画面部品（`hx-*`）を作るとき、直すときに読みます。
書き方は `LEARNINGS.md` と同じです（1項目 1〜3行、太字の主張を先頭に）。新しく学んだことはここに足します。

- **演出は React の再描画に乗せない。** パーティクルとフラッシュは Canvas に ref で命令、シェイクとズームは `element.animate()`、ラビッドパは rAF で innerHTML を差し替え。打鍵ごとの state 更新は HUD の数値だけにした。
- **入れ物を scaleY でつぶす演出では、背景の帯と中身（キャラ・文字）を別の要素に分ける。** 開始カウントダウンで、帯ごとつぶすと中のラビッドパもつぶれ、「飛んでいく」動きと両立しなかった。帯は絶対配置の兄弟要素にして、中身は別の flex の層に置く。キャラの移動は `element.animate()`、行き先は `getBoundingClientRect()` から計算する。
- **全画面フラッシュは連打で重なって出題文字が白くかすむ。** 打鍵ごとのフラッシュは弱く短く（約0.1秒で消える）し、強いフラッシュの最中は弱いフラッシュで上書きしない（`EffectCanvas.tsx` の `flash`）。
- **`hx-btn` は overflow: hidden で中身が中央寄せ。** 長いラベルに `whitespace-nowrap` を付けると左右が切れる（スキルツリーのノードで発生）。折り返しを許し、文字側に `min-w-0` を付ける。
- **`hx-btn-in` の中の文字は、ボタンを横に3つ以上並べると1文字ずつ縦に折り返す。** ガチャ・図鑑・リザルトで発生。短いラベルのボタンには `hx-btn-in whitespace-nowrap` を付け、並びは `md:flex-wrap` で次の段に送る。
- **【重大】`hx-unskew` は `display: block` を持っていて、Tailwind の `flex` を打ち消していた。** 「Lv」とゲージ、「EXP」とゲージなどが横に並ばず縦に重なって文字が読めなかった（ユーザー指摘）。`.hx-unskew:not(.flex):not(.grid)` に直した。自作クラスに display を書くときは、ユーティリティと同じ要素に付かないか確かめる。
- **`leading-none` の大きな数字は、行の箱より上にはみ出して、すぐ上の小さな見出しにかぶる。** プレイ画面の もんだい／SCORE／タイム で 8〜10px。見出し側に `mb-1.5 md:mb-2.5` を入れた。跳ねるアニメ（`dopa-combo-pop`）は `origin-top`／`origin-bottom` で見出しと逆向きに広げる。
- **あとから読みこむ絵に切り替える演出は、切り替えた直後の1回めが古い描き方で出る。** 図鑑でエフェクトをつけた瞬間のはじけ方が丸と星のままだった。その場で切り替える画面では、候補をぜんぶ先に読みこむ（`EffectCanvas` は `effect` props があるとき全種を読む）。
- **タイトルは「はちゃめちゃタイプ」（2026-10-06 決定）。デザインは「ネオン×ステッカー×コミック」。** 部品は `index.css` の `hx-*`（`hx-btn`＋色クラス、`hx-tag`、`hx-panel`、`hx-sticker`、`hx-burst`、`hx-gauge`、`hx-tape`）、色は Tailwind の `neon-*`（`:root` の CSS 変数と同じ値）。新しい画面はこの部品で組む。`brand-*` と開発者設定画面は元アプリのまま残してある。
- **`hx-btn` と `hx-tag` は skewX(-8deg) で傾けてある。** 中身は `hx-btn-in`／`hx-unskew` で包んで傾きを戻す。傾けた部品に `dopa-wiggle` など transform のアニメを直接付けると傾きが消えるので、外側に1枚 div をかぶせて付ける。
- **カットインは `GameScreen.tsx` の `showCutin`（combo／tier／fever の3種、強いものを弱いもので上書きしない）。** 見た目を確かめるときは、`animation-play-state: paused` と負の `animation-delay` を当てる style を先に差し込んでから発火させると、途中の絵で止めてスクリーンショットが撮れる。
- **エフェクトの絵は `utils/items.ts` の `sprite`（名前）で決まり、`EffectCanvas` が `/assets/images/fx/fx_<名前>_1〜4.webp` を読む（v0.21）。** 絵になるのは、はじけるパーティクルの半分と、下からわくキラキラだけ。飛ぶ文字・輪・花火・紙ふぶき・残り半分の丸と星は色表（`colors`）のまま。絵が読めないときは丸と星に戻る。大きさは長いほうの辺でそろえる（はじける 22〜44px × 強さ、わく 24〜48px）。
- **FEVER はゲージで続く（v0.24、ユーザー決定）。** 入ると満タン、時間で減り（何もしなければ 10秒）、1打 +3・単語 +5 で回復、ミスで −10、空で終わる。FEVER 中に 15 / 20 / 25打で段階が上がり、スコア ×2 → ×4 → ×8 → ×16（`gameRules.ts` の `FEVER_LEVELS`。段階ごとに減る速さも上がる）。`GameScreen.tsx` では `gameRef` の `gauge` `feverLevel` `feverKeys` が正本で、50ms ごとの interval が減らす（`pausedAtRef` が 0 でなければ減らさない）。ゲージの幅は `paintFeverGauge` が DOM に直接書く。段階ごとの派手さは `FEVER_FIREWORK_MS` などの配列。段階アップの帯（`feverup`）は出題を隠さないので、ゲームを止めない。
- **ゲージの増減の見た目は `utils/gaugeFx.ts` の `playGaugeFx(wrap, kind, opts)`（v0.24）。** DOM に直接 `element.animate()` を当てるだけの関数で、数値には触れない。`.hx-gauge` は skewX で傾いていて overflow: hidden なので、ゆれ・広がる枠・数字は、傾いていない入れ物（`gaugeWrapRef`）に付ける。確認は `Element.prototype.animate` を差し替えて、ゲージ関係のアニメだけ 30% の位置で `pause()` すると、途中の絵を撮れる。
- **コインと EXP は `GameStats.rewardScore`（FEVER を ×2 までで数えたスコア）で計算する（v0.24）。** 画面のスコアをふくらませる変更を足すときは、`addScore(points, reward)` の2つめに「ふくらませない点」を渡す。こうしておくと、レベル・ガチャの進む速さ（§7.4）を触らずにスコアだけインフレさせられる。`bonusScore` もごほうび用の点で数えている。
- **∞ ランクは組み合わせごとの固定値（`INFINITY_THRESHOLDS`、v0.24）。** 倍々の点は問題の長さで 10倍ちがい、係数では合わない。FEVER の数値を動かしたら、試算を回して ∞ と 練習の SSS を見直す。
- **FEVER 突入の演出は CSS（`index.css` の `hx-fever-*`、2.4秒）と JS（`feverIntro` の `later`）で時間を合わせてある。** 長さを変えるときは `CUTIN_MS.fever`・CSS の 2.4s・`feverIntro` の待ち時間の3か所。FEVER 中に `dopa-rainbow-border` と別のアニメのクラスを同じ要素に付けると `animation` が上書きしあうので、2つを1つのクラスにまとめた（`hx-fever-frame`）。
- **ガチャの演出は「台本（`utils/gachaShow.ts` の `buildGachaShow`）→ 進行（`GachaScreen.tsx` の `runSteps` → `open` → `finish`）→ 見た目（`GachaCapsule.tsx` と `index.css` の `hx-capsule-*` `hx-gacha-*`）」に分けてある（v0.25）。** 長さとフェイントの割合は台本の定数だけ触る。SSR のカットインは FEVER 突入のクラス（`hx-fever-dim` など）を `animationDuration` だけ変えて使い回している。飛ばせる音（ガタガタ）は `playGachaRattle` が止める関数を返す。
- **カットインの大きな文字は `components/ShoutText.tsx`（`ShoutText` と札の `ShoutSub`）で出す（2026-10-06、画像なし・CSS だけ）。** 見た目は `index.css` の `hx-shout-*`。1文字ずつ「黒ふち＋細い白ふち＋右下に落ちる影（本体の text-shadow）」と「濃淡と光沢（::after の background-clip: text）」の2枚重ね。色は `--s1〜--s3` で、1つの色あいの濃淡だけにする（白→黄→オレンジ→ピンクと混ぜ、紫の側面と白いぼかしを付けた最初の版は「素人っぽい」とユーザー指摘）。影は1方向・ぼかしなし。英字1文字だけの語（W ボーナス の W）は自動で大きな水色になる。いまは FEVER 突入・段階アップ・ボーナスの3つだけに当ててあり、コンボ・段階（tier）・だいかくせい・ガチャの SSR は `hx-sticker` のまま。
- **`hx-num`（JetBrains Mono）をかなの混ざる文字に付けない。** かなは等幅の代わりのフォントに落ち、英字だけ細い斜体になって浮く（「W ボーナス!!」でユーザー指摘）。かな混じりは `font-pop` のまま出す。
- **太い `-webkit-text-stroke`（0.4em）は W や V の角がとがって飛び出す。`stroke-linejoin: round` は HTML の文字には効かない。** 外ふちは、ふち付きの文字の影を 30度きざみでずらして重ねると丸くなる。
- **ゴールデンワードの演出は3か所（2026-10-06）。** 出た瞬間は `GameScreen.tsx` の `loadWord`（フラッシュ・輪・はじけ・ゆれ）、お知らせは `popups` の kind `golden`（画面下の金の帯 `hx-gold-band`、1.5秒 = `addPopup` の寿命）、打っているあいだは `hx-gold-text-max`（着地して鼓動）・`hx-gold-sweep`・金のテープ・`GOLDEN_AMBIENT`。帯を上に置くと GREAT!／○コンボの帯と重なるので下にした。帯は skewY で端が 27px ほど上がるので、高さは 13vh・ラビッドパは 14vh までにして出題エリアの下端にかけない（1280x720 で 帯の上端 599.6 ／ 出題の下端 597）。ひかえめは もとの帯のまま。
