# 蔬食菜單（多天多餐菜單、用量計算、採購清單）

## 先試用
直接用瀏覽器開啟 `index.html`。`config.js` 還沒填 Firebase 設定時會進入示範模式，上方可以切換角色，資料只存在這台裝置。

## 正式安裝

### 1. 建立 Firebase 專案
1. 到 https://console.firebase.google.com 建立**新的專案**，不要和其他系統共用，免費額度才不會互相占用。
2. 維持免費的 Spark 方案，不需要綁信用卡。
3. 「Authentication → 登入方式」開啟**電子郵件／密碼**和**匿名**兩項。
4. 「Firestore Database」建立資料庫，選正式版模式，地區可選 `asia-east1`（台灣）。

### 2. 貼上安全規則
到「Firestore Database → 規則」，用 `firestore.rules` 的全部內容取代原本內容，按「發布」。
**這一步不能省略**，編輯權限靠它保護。

### 3. 填入設定
到「專案設定 → 您的應用程式」新增網頁應用程式，把 `apiKey`、`authDomain`、`projectId`、`appId` 貼到 `config.js`。
這些值可以公開，真正的保護來自安全規則。

### 4. 放上 GitHub Pages
1. 建立新的 repository，上傳這個資料夾裡的所有檔案。
2. 「Settings → Pages」選擇 `main` 分支。
3. 回到 Firebase「Authentication → 設定 → 授權網域」，加入 `你的帳號.github.io`。

### 5. 設定第一位管理者
1. 開啟網站，按「申請帳號」完成申請。
2. 到 Firebase「Firestore Database → 資料」，打開 `users` 裡你的那一筆。
3. 把 `role` 從 `pending` 改成 `admin`。
4. 重新整理網站，到「管理」按「匯入首批資料」。

之後其他人申請帳號，都可以直接在「管理」頁核准。

## 上線前請檢查權限
1. 按「進入系統」以一般使用者身分查看料理，應該看不到編輯按鈕和採購清單。
2. 用烹飪組長帳號登入，應該可以改食譜和食材、建立菜單、勾選採購清單，但不能更換照片，也不能修改別人的菜單。
3. 刪除一份菜單後，管理者應該可以在「管理」頁救回。

## 資料說明
- 95 種食材的產季和可食率是起始預估值。
- 65 道料理都是草稿，份量以 1 桌 10 人為基準，尚未試做。
- 「書香湯」還沒有用料，「書香麵」目前只有麵條，請烹飪組長補上。

## 檔案
| 檔案 | 內容 |
|---|---|
| `index.html`、`style.css` | 頁面與樣式 |
| `config.js` | Firebase 設定 |
| `seed.js` | 首批食材與料理 |
| `logic.js` | 搜尋和用量計算 |
| `store.js` | 資料讀寫、快取和版本檢查 |
| `xlsx.js`、`import-template.xlsx` | 讀取 Excel 與批次匯入範本 |
| `app.js` | 畫面與操作 |
| `manifest.webmanifest`、`icon-*.png`、`apple-touch-icon.png`、`favicon-48.png` | 安裝到手機的名稱與圖示 |
| `firestore.rules` | 資料庫安全規則 |
