# Changelog

## v1.0.1 — 2026-12-20
- 改名：Kenny 揀定「敬拜投影台 WorshipStage HK」（唔用原推薦名），全程式顯示名稱、manifest、README 三語、範本說明同步更新；倉庫名改用 `worshipstage-hk`。本機儲存 key 保留唔改，用戶資料唔受影響。商標／域名／社交未查，公開前先查。
- 三語驗證：繁（預設香港用字）／簡／英即時切換並記住選擇，一般模式頂欄可切換，317 keys 三語對齊，改名後三語標題正確；經文範本說明補簡體同英文版（範本格式例子仍以繁體寫成，內容可填簡／英經文）。
- 版面用色打磨：深青綠主色＋暖金色點綴（開始投影金色漸變、選中狀態金色底線、步驟 pill 同範本 chip 暖色分組、標題金色短線），Preview 金點／Live 紅框紅標一眼分到；對比檢查 WCAG AA（內文 15.4:1、次要文字 5.2:1、白字深青綠 5.5:1、白字暖金 5.0:1、高對比模式 19.6:1），強調掣由 3.2:1 修正至 5.0:1。
- Canva 連結匯入：嚴格驗證 https://www.canva.com/design/... 公開檢視連結，轉 view?embed 嵌入投影（sandbox iframe），加入程序清單；誠實標示需網絡、設計變公開、翻頁由 Canva 播放器控制，教學推薦下載 PDF／PNG／MP4 再匯入。Canva Connect API 直連列加強候選。
- PowerPoint／Keynote：打包 JSZip 3.10.1（MIT／GPLv3 雙授權選 MIT，授權檔入 repo，離線可用）；.pptx 本機解析投影片尺寸次序、文字框位置字體顏色對齊、圖片、講者備註，生成可編輯 Slide 組連還原檢查報告；舊 .ppt 唔支援、加密唔破解。.key 抽取 QuickLook Preview.pdf 走 PDF 流程，只得封面預覽就清楚提示匯出 PDF。教學三語更新。
- 測試增至 Node 107/107（Canva 解析拒絕、pptx 次序文字圖片備註表格警告、keynote 三分支、317 keys）。

## v1.0.0 — 2026-12-20
首版（新版 Limelight）：
- iPad 優先雙模式三語 PWA，經文（公版示範節錄＋四種範本匯入＋經文庫）、歌詞、投影片編輯、匯入中心（影片／圖片／PDF／音訊）、即打即出、預覽／直播 Take、投影、輸出設定＋測試圖、程序清單、舞台屏、Drive/OneDrive 兩層、AI 5 槽（可選）、備份匯出入。
- PDF.js 3.11.174 legacy build 打包離線（Apache-2.0）。
- Node 測試 82/82、瀏覽器截圖測試（iPad 直／橫／Pro／Split View／iPhone／桌面／1920×1080／4:3）。
