# my-photo-blog

[English](README.md)

給攝影師用的開源相簿網站。純靜態、速度快，照片的顏色原樣呈現。

![cloud.filmz 首頁：神戶港的夜景填滿整個畫面，左下是細明體的相簿標題](docs/home.jpg)

實際網站：[gallery.imshao.dev](https://gallery.imshao.dev)

## 特色

- **相簿像電影一樣開場。** 封面填滿整個螢幕，手機也是，往下滑時下一本會蓋上來。
- **沒有空隙的照片牆。** 大圖小圖輪流出現，橫幅直幅怎麼混都排得整齊。相簿裡的照片不裁切，也不打亂你排的順序。
- **好用的檢視器。** 可以滑動、雙指縮放、用方向鍵切換。網址跟著照片走，每一張都能單獨分享，返回鍵也正常。
- **黑底或白底。** 一個設定，整個網站跟著換。
- **真正的標題字體。** 中日英文標題都用細明體，每一頁只帶用得到的字，幾 KB 就夠，不用載入 8 MB。
- **自動讀相機資料。** 拍攝參數、相機、鏡頭、日期。不會讀 GPS 位置。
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
       featured: true # 自己占一整列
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
  Sanity -->|webhook| Hook[Deploy Hook]
  Hook --> Build[Workers Builds]
  Sanity -->|相簿、文字| Build
  Build --> Site[Workers 上的靜態網站]
  Studio <-->|照片、相機資料| Importer[匯入 Worker]
  Importer <--> R2[(R2 bucket)]
  R2 -->|依需要縮圖| Site
```

訪客看到的文字全部來自 Sanity，程式庫裡只有連線資訊。

1. **Sanity。** 在 [sanity.io/manage](https://www.sanity.io/manage) 建立專案，dataset 設成公開。到 _API_ 頁把你的網址和 `http://localhost:4321` 加進 CORS origins，並允許 credentials。
2. **R2。** 建立 bucket、接上自訂網域，再替那個網域[打開圖片轉換](https://developers.cloudflare.com/images/optimization/transformations/overview/)。
3. **連線資訊。** 把專案 ID 和 bucket 的網域填進 `gallery.config.ts`。
4. **匯入 Worker。** 在 `importer/wrangler.jsonc` 填 bucket 名稱，執行 `npm run deploy:importer`，再把它印出的網址填進 `gallery.config.ts`。只有能編輯你 Sanity 專案的人，才能透過它上傳和查看照片，而且它不會覆蓋任何檔案。
5. **網站。** 在 Cloudflare 後台用你的 repo 建立 Worker，建置指令 `npm run build`，部署指令 `npx wrangler deploy`。
6. **發布就重建。** 在 Worker 設定裡替 `main` 建立 [Deploy Hook](https://developers.cloudflare.com/workers/ci-cd/builds/deploy-hooks/)。到 Sanity 新增 webhook，文件建立、更新、刪除時用 `POST` 呼叫它，filter 填 `_type in ["album", "siteSettings"]`。

接著打開網站的 `/admin`：

- **網站設定**：名稱、介紹、關於頁、連結、授權說明、語言和背景顏色。
- **相簿**：填名稱和網址路徑，把照片拖進來，點一張當封面，然後發布。大約一分鐘後網站就會更新。

照片會原檔上傳、照檔名排序，相機資料直接從檔案讀。上傳到一半斷掉的話，把同一批照片再拖一次，只會補傳缺的。說明可以一張一張打，也可以一次貼上多行文字，一行填一張。照片已經在 bucket 裡的話，也可以整個資料夾匯入。

訪客看到的是縮圖，但知道檔名的人可以直接打開 bucket 裡的原圖，而相機的檔名是流水號，很好猜。上傳你願意公開的尺寸就好，或是[限制原圖的存取](https://developers.cloudflare.com/images/optimization/transformations/control-origin-access/)。

Cloudflare 免費方案[每月有 5,000 次圖片轉換](https://developers.cloudflare.com/images/pricing/)。一張照片最多用五次，一種尺寸算一次，封面會再多兩次給手機用。

### 換別的圖片服務

`gallery.config.ts` 的 `images` 只需要一個 `url` 函式：

```ts
images: {
  url: (key, { width, height, quality = 85 }) =>
    `https://img.example.com/${key}?w=${width}&q=${quality}${height ? `&h=${height}&fit=crop` : ''}`,
}
```

只有手機上的封面會帶 `height`，要裁成填滿螢幕的比例。

## 改外觀

- **顏色和尺寸**：`src/styles/global.css` 最上面的變數。
- **標題字體**：安裝任何含 TTF 或 OTF 的字體套件，再改 `src/lib/display-font.ts` 的 `FONT`。
- **相簿頁的節奏**：`src/lib/wall.ts` 的 `WIDE` 和 `NARROW`。
- **文字和語言**：`src/lib/i18n.ts`。

## 指令

| 指令                      | 用途                                          |
| ------------------------- | --------------------------------------------- |
| `npm run dev`             | 你的網站 `localhost:4321`，Studio 在 `/admin` |
| `npm run demo`            | 範例網站                                      |
| `npm run build`           | 把你的網站建置到 `dist/`                      |
| `npm run check`           | 型別檢查                                      |
| `npm test`                | 單元測試                                      |
| `npm run test:e2e`        | 用範例網站跑瀏覽器和無障礙測試                |
| `npm run format`          | 整理程式碼格式                                |
| `npm run deploy:importer` | 部署匯入 Worker                               |

## 授權

程式碼採用 [MIT 授權](LICENSE)。可以使用、修改、販售，接案也可以，只要保留授權文字。

- **照片**：gallery.imshao.dev 和截圖裡的照片屬於 © cloud.filmz，不在授權範圍內。
- **範例圖片**：`content/albums` 裡的圖是程式產生的，屬於公眾領域（[CC0](https://creativecommons.org/publicdomain/zero/1.0/)）。
- **字體**：Noto Serif JP 和 Inter，採用 [SIL Open Font License](https://openfontlicense.org)。
- **檢視器**：[PhotoSwipe](https://photoswipe.com)，MIT 授權。

歡迎貢獻，請看 [CONTRIBUTING.md](CONTRIBUTING.md)。
