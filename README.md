# 一隅書房 | Yiyu Library

輕量且注重隱私的數位書庫與線上閱讀框架。適合個人部署，也適合用於學習前端開發。

**公開框架版：不附帶電子書、封面、正文、目錄、搜尋索引、實際邀請碼或加密書籍資料。**

[線上框架入口](https://mzhan9470-png.github.io/jingying-weilai-reader/) · [原始碼](https://github.com/mzhan9470-png/jingying-weilai-reader)

## 功能與專案特色

| 模組 | 說明 |
| --- | --- |
| 書架 | 空書架預覽、書名與作者搜尋；加入合法資源後可顯示藏書 |
| 閱讀器 | 章節導覽、目錄篩選、全文搜尋、字號調節、淺色與深色模式 |
| 進度 | 儲存在本機、JSON 匯入與匯出 |
| 加密架構 | 保留邀請碼解鎖、PBKDF2-SHA256 金鑰衍生及 AES-256-GCM 解密功能；公開預覽不啟用實際邀請碼 |
| 部署 | HTML/CSS/JavaScript 靜態網站，可使用 GitHub Pages |

## 檔案結構

- index.html：頁面入口
- library.js：書架、閱讀器、加密與本機進度邏輯
- config.json：執行模式；預設 framework（空書架）
- style.css / library.css / book.css：介面和閱讀樣式
- progress-backup.html / progress-backup.js：進度備份輔助頁面

## 使用與部署

將存放庫部署至 GitHub Pages，或使用本機 HTTP 伺服器開啟。框架模式無需邀請碼，預設沒有書籍。若要啟用實際閱讀與加密模式，部署者須自行產生合法授權的書籍資料、加密目錄和邀請碼設定；本存放庫不提供這些資料或產生工具。不要將個人金鑰、實際邀請碼、未授權書籍或私人閱讀紀錄提交至公開存放庫。

## 安全與限制

靜態邀請碼機制不等同於線上帳號身分驗證，也不提供即時停用存取權限、雲端同步或集中管理後台。歷史提交可能保留先前資源；目前框架版不包含實際書籍。閱讀進度預設只儲存在目前裝置。專案保留既有 Git 歷史，不代表歷史資料已完全移除。

## 使用技術

HTML5 · CSS3 · JavaScript · Web Crypto API · LocalStorage · GitHub Pages

另保留原有 fitness/ 獨立頁面，不屬於書庫資源。
