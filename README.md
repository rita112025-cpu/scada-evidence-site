# SCADA Evidence-First Workflow

GitHub Pages 可直接部署的靜態網站，用來說明 SCADA / BASECOM / Cable Tray / BIM 的三層證據查核架構。

## 結構

- `index.html`：主頁
- `styles.css`：樣式
- `script.js`：Prompt 複製功能、載入並渲染 `data/*.json`
- `data/index.json`：資料集索引（新增 Cable Tray、配管、淨距、BASECOM 等資料時的入口）
- `data/pull-box.json`：拉線箱規範查核資料（skill `xdmrt-pullbox-requirements`）
- `data/evidence-cards.json`：證據卡片（規範與數值、圖面與模型檢查、送審注意事項），每張附來源、來源判定、適用情境與使用界線
- `tools/validate_cards.py`：證據卡片資料檢查（僅用 Python 標準函式庫）

## 資料架構

網站內容採資料與 UI 分離：頁面只保留語意容器，數值、速查表列、「來源未找到」與使用界線都由 `script.js` 以 `fetch` 讀取 `data/*.json` 後渲染。

- 新的 evidence 類別，請優先新增 `data/<name>.json` 並登錄到 `data/index.json`，不要把大量規則直接硬寫進 HTML。
- 資料狀態必須保留原意：CONFLICT / TBD / needs-review 不得自行改成 confirmed；「未找到」不等於「不存在」，不得自行補值。
- 目前 `data/pull-box.json` 只是 skill 摘要資料，不是 94 條規則全文；規則全文與逐條 evidence 仍以 skill 的 `rules.json` 為準，日後匯入時再另訂 evidence schema。

## 證據卡片（`data/evidence-cards.json`）

- 每張卡片欄位：`id`、`category`、`title`、`content`、`values`（選填）、`source_verdict`（來源自己的判定，原文保留）、`status`、`applies_when`、`limits`、`next_action`（選填）、`sources[{ref, locator, cited_original}]`。
- `sources` 為來源清單；卡片的 `ref` 必須對應其中一筆。
- 卡片原本轉錄自二手整理資料；2026-12-18 已逐張回查原文。`status` 只能使用 `allowed_status`（CONFLICT / TBD / UNVERIFIED / MEASUREMENT REQUIRED / SOURCE CHECK REQUIRED / SOURCE CHECKED），不得標 PASS / FAIL / CONFIRMED。
- `SOURCE CHECKED`：主張已和原文逐項核對、結果一致，且卡片 `sources` 附原文位置（文件編號＋章節＋PDF 頁碼）。它只代表「原文確實這樣寫」，不代表業主或廠商核准。原文缺件或只能部分驗證的卡片不得標 SOURCE CHECKED。
- 原文來源的 `id` 以 `ORIG-` 開頭（業主、廠商發行文件），內部彙整表以 `INT-` 開頭；SoW 以 V6（Revision 005）為比對基準。
- 公開版不放個人姓名、本機磁碟路徑與金額；驗證腳本會擋下磁碟路徑與金額字樣。

新增或修改卡片後執行：

```bash
python tools/validate_cards.py
```

## 本機預覽

資料以 `fetch` 載入，用 `file://` 直接開啟會被瀏覽器的 CORS 限制擋下（拉線箱區塊會顯示載入失敗訊息）。請透過 HTTP server 預覽：

```bash
python -m http.server 8765
```

然後開啟 `http://localhost:8765/`。部署到 GitHub Pages 後不受影響。

## GitHub Pages 部署

1. 建立 GitHub Repository。
2. 將本資料夾的網站檔案（含 `data/`）與 README 上傳到 repo 根目錄。
3. GitHub → Settings → Pages。
4. Source 選 `Deploy from a branch`。
5. Branch 選 `main`，Folder 選 `/ (root)`。
6. 儲存後等待 GitHub Pages 建置完成。

不需要 Node.js、不需要 build、不需要任何外部 CDN。
