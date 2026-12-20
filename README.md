# 敬拜投影台 WorshipStage HK v1.0.1

免費、冇廣告、本地優先嘅 **iPad 教會投影** WebApp/PWA，畀香港中小教會、團契、主日學義工三步出屏：揀經文／歌詞／投影片 → 睇預覽 → 投影。舊 Limelight App（Ocean Reef Studios，最後 v3.2.4／2017，已 End of Life）嘅新版替代，唔用 Limelight 做公開品牌（商標風險）。

## 名稱（已定名）
**敬拜投影台 WorshipStage HK**——Kenny 2026-12-20 揀定（唔用原推薦名）。功能直白，一聽就知係崇拜投影工具。商標／域名／社交未查，公開前先查。
圖示：深綠底、聚光燈光束＋白色文字行（`icon.svg`，另有 PNG 192/512/180/32）。

## 功能
- **一般模式**大字大掣：經文、歌詞／文字、投影片、匯入中心、即打即出、投影；**進階模式**先出媒體庫、程序清單、舞台屏、資料／雲端、AI。雙模式記住選擇。
- **經文**：中文書卷名／簡稱搜尋（約翰福音3:16、約3:16-18、詩23）、每頁節數、收藏／最近、廣東話朗讀（裝置 TTS）。內置只係**公版示範節錄**（和合本 1919／World English Bible，唔係完整聖經，見 `docs/授權來源.md`）；完整文本用範本系統匯入：快速貼上／逐節／CSV／講道清單四種範本（`docs/templates/`，程式內可下載）、貼上匯入、表格填寫、經文庫、匯入檢查報告、重複提示。
- **歌詞／文字**：貼上分頁、.txt 匯入（單首／多首 `# 歌名`）、空行／`---` 分段、`[副歌]` 跳段、每頁 2/3/4/6 行、雙語逐行、歌名／作者／CCLI／版權行投影顯示、歌詞庫搜尋收藏。唔夾帶未授權歌詞。
- **投影片編輯**：範本（標題／經文／歌詞／宣佈／下三分一／講道大綱／圖片／空白）、16:9／4:3／1:1、文字框拖拉縮放雙撳改字、圖片框、形狀、圖層次序／鎖定／隱藏、undo/redo、每頁備註／轉場／自動播放、經文歌詞一鍵生成 Slide 組、匯出 PNG／列印 PDF／JSON／.txt。
- **匯入中心**：Canva 公開連結嵌入投影（嚴格驗證 canva.com/design 連結、需網絡、設計會變公開；最穩路線下載 PDF／PNG／MP4 再匯入）、PowerPoint .pptx 直接匯入（JSZip 本機解析文字框／圖片／備註生成可編輯投影片，還原程度檢查報告；舊 .ppt 唔支援）、Keynote .key 抽取預覽 PDF／封面（新版多數只得封面，完整內容匯出 PDF 最穩）、影片 MP4/MOV/WebM（播放控制、裁剪起止、字幕 .srt/.vtt、循環靜音、背景影片）、圖片多圖成頁／相簿輪播、PDF 本機逐頁縮圖揀頁生成投影片（PDF.js 打包離線，Apache-2.0；加密 PDF 唔破解）、音訊。經 iPad 檔案 App／Drive／OneDrive／相簿／拖放，全部本機 IndexedDB，唔上傳。
- **投影**：預覽 Preview／直播 Live 分離＋Take（進階）、全屏大字自動縮放、點擊／滑動／鍵盤／簡報筆翻頁、B 黑屏 W 白屏 L 標誌屏 Esc、進度、轉場、Wake Lock、即打即出覆蓋層、圖層開關（背景／文字／訊息／標誌）、主題／版式（全屏／下三分一／標題＋內文）。
- **輸出設定**：1920×1080 邏輯畫布向量縮放、輸出比例 16:9/4:3/16:10/跟隨螢幕、填滿方式（完整顯示／填滿裁切／模糊填邊）、安全邊距 0–8%、字體縮放、解像度測試圖、輸出資訊面板。WebApp 唔可以強制改投影機解像度。
- **程序清單**：經文／歌／Slide／圖片／影片／PDF 頁／黑屏／倒數／時鐘混合排序、複製、多場儲存、列印大字程序表、匯出 .txt。
- **舞台屏**：第二視窗同步目前／下一頁／和弦（只出舞台屏）／備註／時鐘／倒數（BroadcastChannel，要手動拖去第二屏）。
- **Drive／OneDrive**：即用層經 iPad 檔案選擇器匯入 .txt、系統分享匯出，唔使申請；進階層自備 OAuth Client ID（Google drive.file／OneDrive Files.ReadWrite.AppFolder 最小權限），未設定顯示未連接，真帳號連線未驗。
- **AI（可選，進階）**：最多 5 槽，本地 Ollama／LM Studio 優先，Key 只存裝置、匯出剔除；只整理宣佈／校對／建議經文出處，輸出草稿要人確認。無 Key 核心功能照用。
- **三語**繁（預設香港用字）／簡／英即時切換（317 keys × 3）、字體三檔、高對比、減少動畫、鍵盤、aria、焦點可見。PWA 離線、溫和更新提示。
- **私隱**：冇廣告、冇追蹤、冇帳號；資料只存裝置，JSON 備份剔除 AI Key／Client ID／token，一鍵清除。

## 誠實界線
唔扮 PowerPoint/Keynote 完整相容（.pptx 直接匯入係文字框／圖片／備註還原，動畫／SmartArt／圖表可能走樣；版面要準匯出 PDF）；NDI/SDI／多路硬件輸出、原生雙屏控制、ProPresenter 檔案格式，WebApp 做唔到，列桌面版路線圖。iPad Safari 影片以 H.264+AAC 最穩，HEIC 視乎支援。真 iPad AirPlay/HDMI、真投影機、廣東話朗讀音質、真 AI Key、真 Drive/OneDrive 連線、商標查冊未驗。

## 試用
開 `index.html`（或部署後網址），iPad Safari 分享 → 加入主畫面。測試：`node tests/run-tests.js`、`python3 tests/browser_test.py`。

倉庫名：`worshipstage-hk`（私人試點，公開／Pages 另經批准）。只上 GitHub，唔放 Cloudflare。

## 授權
MIT License 開源，冇廣告版、免費、任何人都可以用。見 [LICENSE](LICENSE)。PDF.js 為 Apache-2.0，見 `vendor/LICENSE-pdfjs.txt`；JSZip 3.10.1 雙授權 MIT／GPLv3，本程式選 MIT，見 `vendor/LICENSE-jszip.txt`。經文授權見 `docs/授權來源.md`。
