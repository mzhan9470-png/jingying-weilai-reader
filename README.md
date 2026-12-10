# 一隅书房 | Yiyu Library

轻量化、注重隐私的数字书库与在线阅读系统框架。面向个人部署与前端开发学习。

**公开框架版：不附带电子书、封面、正文、目录、搜索索引、真实邀请码或加密书籍数据。**

[在线框架入口](https://mzhan9470-png.github.io/jingying-weilai-reader/) · [源代码](https://github.com/mzhan9470-png/jingying-weilai-reader)

## 功能与项目特色

| 模块 | 说明 |
| --- | --- |
| 书架 | 空书架预览、书名与作者搜索；添加合法资源后可显示藏书 |
| 阅读器 | 章节导航、目录筛选、全文搜索、字号调节、日夜主题 |
| 进度 | 本机保存、JSON 导入与导出 |
| 加密架构 | 保留邀请码解锁、PBKDF2-SHA256 密钥派生及 AES-256-GCM 解密实现；公开预览不启用真实邀请码 |
| 部署 | HTML/CSS/JavaScript 静态站点，可使用 GitHub Pages |

## 文件结构

- index.html：页面入口
- library.js：书架、阅读器、加密与本地进度逻辑
- config.json：运行模式；默认 framework（空书架）
- style.css / library.css / book.css：界面和阅读样式
- progress-backup.html / progress-backup.js：进度备份辅助页面

## 使用与部署

将仓库静态发布至 GitHub Pages，或使用本地 HTTP 服务打开。框架模式无需邀请码，默认没有书籍。若要启用真实阅读与加密模式，部署者须独立生成合法授权的书籍数据、加密目录和邀请码配置；本仓库不提供这些数据或生成工具。不要将个人密钥、真实邀请码、未授权书籍或私人阅读记录提交至公开仓库。

## 安全与限制

静态邀请码机制不等同于在线账户身份验证，也不提供实时封禁、云端同步或集中管理后台。历史提交可能保留此前资源；当前框架版不包含真实书籍。阅读进度默认只保存在当前设备。项目保留既有 Git 历史，不代表历史数据已彻底清除。

## 技术栈

HTML5 · CSS3 · JavaScript · Web Crypto API · LocalStorage · GitHub Pages

另保留原有 fitness/ 独立页面，不属于书库资源。
