# 敬拜投影台 WorshipStage HK v1.3.0

免费、无广告、本地优先的 **iPad 教会投影** WebApp/PWA，给香港中小教会、团契、主日学义工三步出屏：选经文／歌词／投影片 → 看预览 → 投影。是已 End of Life 的旧 Limelight App（Ocean Reef Studios，最后 v3.2.4／2017）的替代，公开品牌不用 Limelight（商标风险）。

## 名称（已定名）
**敬拜投影台 WorshipStage HK**——Kenny 2026-12-20 选定（不用原推荐名）。商标／域名／社交未查，公开前先查。

## 功能
一般模式大字大钮（经文、歌词、投影片、汇入中心、即打即出、投影）；进阶模式才显示媒体库、程序清单、舞台屏、资料／云端、AI。经文支援中文书卷／简称搜寻（约3:16-18、诗23），内置完整圣经：和合本 1919（繁体）全文 66 卷＋World English Bible 全文（均公有领域，分卷懒载入、离线快取，书卷／章／节选择器），其他译本用四种范本（快速贴上／逐节／CSV／讲道清单）汇入，有经文库和汇入检查报告。歌词 .txt 汇入、标签／调性／BPM 歌库筛选、[副歌] 跳段、和弦移调＋Capo、双语、CCLI 使用记录 CSV 申报表＋串流授权提醒、宣布轮播（背景音乐）、倒数到开场时间。投影片编辑：范本、文字框拖拉缩放、图片框、形状、图层、undo/redo、汇出 PNG／列印 PDF／JSON。汇入中心：Canva 公开链接嵌入（严格验证、需网络、设计会变公开；最稳路线下载 PDF／PNG／MP4 再汇入）、.pptx 直接汇入（JSZip 本机解析文字框／图片／备注，还原检查报告；旧 .ppt 不支援）、.key 预览 PDF／封面抽取、影片（裁剪、字幕、背景影片）、图片相簿、PDF 本机选页（PDF.js 离线 Apache-2.0；JSZip 选 MIT）。预览／直播分离 Take、舞台屏加强（版面自订、倒数变黄／红、即时讯息只给台上）、手机遥控 QR 配对（纯 WebRTC，QR 本机生成，要同一 Wi-Fi，不是云端遥控）、直播下三分一纯色字幕页给 OBS 色度键（不是真 alpha／NDI）、汇入其他平台歌库（OpenLyrics XML、ProPresenter .pro6／.pro 只抽文字连报告、EasyWorship .ewsx、OpenLP .oszl；.db 要先汇出 XML）、程序项目动作巨集、投影即场标注、输出比例／填满方式／安全边距／测试图。Drive／OneDrive 即用层经档案选择器，进阶层自备 OAuth Client ID。AI 可选最多 5 槽，Key 只存装置。三语繁／简／英，PWA 离线，无广告无追踪。

## 诚实界线
不扮 PowerPoint/Keynote 完整相容（.pptx 还原文字框／图片／备注，动画／SmartArt／图表可能走样；版面要准汇出 PDF）；NDI/SDI、真 alpha、原生双屏控制 WebApp 做不到；ProPresenter .pro 只抽文字；手机遥控要同一 Wi-Fi。真 iPad AirPlay/HDMI、真投影机、WebRTC 真机配对、OBS 色度键真机、真 AI Key、真云端连线、商标查册未验。

## 授权
MIT 开源，免费任何人可用。PDF.js 为 Apache-2.0；QRCode for JavaScript（Kazuhiko Arase）MIT，本机生成 QR。经文授权见 `docs/授權來源.md`。
