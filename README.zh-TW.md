# my-photo-blog

[English](README.md)

給攝影師用的開源相簿網站。純靜態、速度快，照片的顏色原樣呈現。

![cloud.filmz 首頁：白牆上掛著一張大照片，旁邊的說明卡寫著標題、相機、鏡頭、拍攝參數和日期](docs/home.jpg)

實際網站：[gallery.imshao.dev](https://gallery.imshao.dev)

## 特色

- **一次看一張。** 首頁一本接一本放出所有相簿，每張照片都夠大、完整，標題、相機、鏡頭和拍攝參數寫在旁邊的說明卡上。
- **三種看法。** 一張一張看、排成格子看、照相簿看，用最上面的三個圖示切換。
- **排得剛好的照片牆。** 相簿裡橫幅直幅怎麼混，每排都排得整齊。照片不裁切，也不打亂你排的順序。
- **每張照片都有自己的頁面**，可以分享，也可以一張一張翻，下面接著後面的照片。
- **好用的檢視器。** 黑暗中只有一張照片，圖說在下方，沒有東西蓋在照片上。可以滑動、雙指縮放、用方向鍵切換。網址跟著照片走，返回鍵也正常。
- **照片自己的顏色**，是說明卡上的一條細線，建置網站時就算好。
- **亮的展場或暗房。** 訪客第一次來時看到哪一種由你決定，他們也可以自己切換。
- **真正的標題字體。** 英文用 Instrument Serif，中日文用細明體，每一頁只帶用得到的字，不用載入 8 MB。
- **自動讀拍攝資訊。** 相機、鏡頭、拍攝參數、日期。不會讀 GPS 位置。
- **可以談授權。** 每張照片都帶版權和授權資料，支援 Google 圖片的「可授權」標記，也能放詢問連結。
- **人人可用。** 支援鍵盤和螢幕閱讀器，每次改動都用 axe 檢查。關掉 JavaScript 也能看。
- 介面有繁體中文、日文、英文，內建 RSS、sitemap 和分享預覽。

## 先試試看

需要 [Node.js](https://nodejs.org) 22.23 以上。

```sh
git clone https://github.com/sychen6192/my-photo-blog.git
cd my-photo-blog
npm install
npm run demo
```

打開 <http://localhost:4321>。範例不需要任何帳號。

## 換成你的相簿

內容從哪裡來，由 `gallery.config.ts` 決定，有兩種做法。

### 用資料夾放照片

最簡單的做法。一個資料夾就是一本相簿，做好的網站可以放在任何靜態空間。

1. 用 `gallery.config.example.ts` 蓋掉 `gallery.config.ts`，填上你的名字和網址。
2. 刪掉 `content/albums` 裡的範例，放進你的照片，一本相簿一個資料夾：

   ```
   content/albums/
     izu/
       album.md        可以不寫
       DSCF3232.JPG
       DSCF3263.JPG
   ```

3. 在 `album.md` 介紹這本相簿，每一行都可以省略：

   ```md
   ---
   title: 伊豆行
   date: 2026-02-14
   location: 靜岡縣河津町
   cover: DSCF3232.JPG
   photos:
     DSCF3232.JPG:
       title: 櫻花樹下的戀人
       featured: true # 自己占一排
     DSCF3263.JPG:
       alt: 藍天下的粉紅色櫻花
   ---

   一兩句話介紹這趟旅行。
   ```

   照片照檔名排序。你在 Lightroom 或 Capture One 寫的標題和說明會自動帶進來。

4. 「關於」頁寫在 `content/about.md`。
5. 執行 `npm run build`，把 `dist` 資料夾放上網。

### 用 Sanity 和 Cloudflare

[gallery.imshao.dev](https://gallery.imshao.dev) 就是這樣跑的。在瀏覽器裡寫內容，照片放在 R2，按下發布網站就會自己重建。

```mermaid
flowchart LR
  Studio["Sanity Studio<br>/admin"] -->|發布| Sanity[(Sanity)]
  Studio -->|照片| Worker["Worker<br>靜態頁、/api"]
  Sanity -->|webhook| Hook[Deploy Hook]
  Hook --> Build[Workers Builds]
  Sanity -->|相簿、文字| Build
  Build --> Worker
  Worker --> R2[(R2 bucket)]
  Worker -->|網頁| Visitors[訪客]
  R2 -->|照片，依需要縮圖| Visitors
```

訪客看到的文字全部來自 Sanity，程式庫裡只有連線資訊。

1. **Sanity。** 在 [sanity.io/manage](https://www.sanity.io/manage) 建立專案，dataset 設成公開。到 _API_ 頁把你的網址和 `http://localhost:4321` 加進 CORS origins，並允許 credentials。
2. **R2。** 建立 bucket、接上自訂網域，再替那個網域[打開圖片轉換](https://developers.cloudflare.com/images/optimization/transformations/overview/)。
3. **連線資訊。** 把專案 ID 和 bucket 的網域填進 `gallery.config.ts`，bucket 名稱填進 `wrangler.jsonc`。
4. **網站。** 在 Cloudflare 後台用你的 repo 建立 Worker，建置指令 `npm run build`，部署指令 `npx wrangler deploy`。
5. **發布就重建。** 在 Worker 設定裡替 `main` 建立 [Deploy Hook](https://developers.cloudflare.com/workers/ci-cd/builds/deploy-hooks/)。到 Sanity 新增 webhook，文件建立、更新、刪除時用 `POST` 呼叫它，filter 填 `_type in ["album", "siteSettings"]`。

接著打開網站的 `/admin`：

- **網站設定**：名稱、介紹、關於頁、連結、授權說明、語言和背景顏色。
- **相簿**：填名稱和網址路徑，把照片拖進來，點一張當封面，然後發布。大約一分鐘後網站就會更新。

照片照檔名排序，相機資料直接從檔案讀。上傳到一半斷掉的話，把同一批照片再拖一次，只會補傳缺的。說明可以一張一張打，也可以一次貼上多行文字，一行填一張。照片已經在 bucket 裡的話，也可以整個資料夾匯入。

**原檔留在你手上。** 放進 bucket 的檔案任何人都能下載，所以 Studio 會先在你的瀏覽器裡把照片縮到長邊 3000 px 再上傳，也不帶拍攝地點這類相機寫進檔案的資料。沒有超過這個大小的照片會直接上傳，不會重新壓縮。要換大小，改 `gallery.config.ts` 的 `studio.uploadSize`。如果你用別的方式放照片進 bucket，請挑願意公開的尺寸。

Cloudflare 免費方案[每月有 5,000 次圖片轉換](https://developers.cloudflare.com/images/pricing/)。一張照片最多用七次：五種尺寸、一張分享預覽，還有建置時量測用的小圖。算起來大約夠 700 張照片。

### 換別的圖片服務

`gallery.config.ts` 的 `images` 只需要一個 `url` 函式：

```ts
images: {
  url: (key, { width, quality = 85 }) => `https://img.example.com/${key}?w=${width}&q=${quality}`,
}
```

## 改外觀

- **顏色和尺寸**：`src/styles/global.css` 最上面的變數，理由寫在 [DESIGN.md](DESIGN.md)。
- **標題字體**：英文的在同一個檔案最上面。中日文的話，安裝任何含 TTF 或 OTF 的字體套件，再改 `src/lib/display-font.ts` 的 `FONT`。
- **網站圖示**：`public` 裡的 `favicon.svg`、`favicon.ico` 和 `apple-touch-icon.png`。
- **一排放幾張照片**：`src/lib/wall.ts` 的 `WALL`。
- **文字和語言**：`src/lib/i18n.ts`。

## 指令

| 指令               | 用途                                          |
| ------------------ | --------------------------------------------- |
| `npm run dev`      | 你的網站 `localhost:4321`，Studio 在 `/admin` |
| `npm run demo`     | 範例網站                                      |
| `npm run build`    | 把你的網站建置到 `dist/`                      |
| `npm run check`    | 型別檢查                                      |
| `npm test`         | 單元測試                                      |
| `npm run test:e2e` | 用範例網站跑瀏覽器和無障礙測試                |
| `npm run format`   | 整理程式碼格式                                |

## 授權

程式碼採用 [MIT 授權](LICENSE)。可以使用、修改、販售，接案也可以，只要保留授權文字。

- **照片**：gallery.imshao.dev 和截圖裡的照片屬於 © cloud.filmz，不在授權範圍內。
- **範例圖片**：`content/albums` 裡的圖和拍攝資訊都是程式產生的，屬於公眾領域（[CC0](https://creativecommons.org/publicdomain/zero/1.0/)）。
- **字體**：IBM Plex Mono、Instrument Serif 和 Noto Serif JP，採用 [SIL Open Font License](https://openfontlicense.org)。
- **版型**：參考 [Sam Becker 的相簿](https://photos.sambecker.com)，程式是這個專案自己寫的。
- **圖示**：[Phosphor](https://phosphoricons.com)，MIT 授權。
- **檢視器**：[PhotoSwipe](https://photoswipe.com)，MIT 授權。

歡迎貢獻，請看 [CONTRIBUTING.md](CONTRIBUTING.md)。
