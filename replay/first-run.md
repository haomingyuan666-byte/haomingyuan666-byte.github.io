# K 线回放训练器 · 免费版 0.4.3-free

适用于 64 位 Windows 10 或 Windows 11。安装需要 Microsoft Edge WebView2 Evergreen Runtime，在当前用户下安装无需管理员权限。[Microsoft WebView2 下载](https://developer.microsoft.com/en-us/microsoft-edge/webview2/)

1. 安装完成后，从开始菜单打开「K线回放训练器 免费版」，即可进入数据设置和训练工作台。基础免费训练免登录，在「我的」可以登录和管理权益。
2. **加密回放**　新资料目录首次启动会自动下载历史行情，可在「数据与设置」查看进度或重试。行情就绪后点「开第一局」。归档从 Binance 公开档案下载，完成后可离线训练。耗时取决于网络，安装包不附带行情。[Binance 公开档案](https://github.com/binance/binance-public-data/)
3. **A 股回放**　先在通达信下载本机历史行情，再到「训练工作台 → 导入 A 股通达信数据」选择含 `vipdoc` 的目录。可读取日线 `.day`、5 分钟线 `.lc5` 或 `.5`、1 分钟线 `.lc1` 或 `.1`。导入回报显示日期、根数和缺口。导入后按实际可用周期选择回放，可选真实规则或「自由训练」。
4. **复权口径**　当前版统一显示「未复权」。导入时会提示本地除权文件的检查状态。由于前复权价格尚未用真实通达信样本核验，本版暂未提供前复权切换。
5. **记录与反馈**　在「历史局」查看成绩单和导出 CSV／JSON。遇到问题时点击「保存反馈包」，将 ZIP 存到本机并检查内容，再自行通过 QQ 群反馈。请附上版本号、操作步骤和预期现象。[官方反馈入口](https://haostudio.me/replay/#community)。

本工具用于模拟训练，不连接实盘或交易密钥，也不提供收益承诺。卸载后仍保留本机归档、导入缓存和训练记录。可在「我的」导出训练备份。

## SmartScreen 与 SHA-256 校验

此安装器未使用 Windows 代码签名证书，Microsoft Defender SmartScreen 可能提示信誉不足。请先核实来源，并将 SHA-256 与可信渠道提供的校验值对照。受管理电脑如阻止运行，请联系管理员。[Microsoft SmartScreen 说明](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation)

将安装器和同名 `.exe.sha256` 放在同一文件夹，打开 PowerShell 执行以下命令。输出 `True` 表示哈希一致。

```powershell
$installer = '.\ReplayLab-0.4.3-free-windows-x64-setup.exe'
$actual = (Get-FileHash -LiteralPath $installer -Algorithm SHA256).Hash
$expected = ((Get-Content -LiteralPath "$installer.sha256" -Raw).Trim() -split '\s+')[0]
$actual -eq $expected
```

## 盲练、预设练习与反馈

软件顶部可进入「盲练挑战赛」和「预设练习包」。挑战在每轮提交后才揭晓下一段合成行情，预设题会给出答后解析，两种训练都可在结算页导出成绩图。

「购买价位」可离线查看 Plus 与 Pro 价格。购买取得激活码后，在「我的 → 邀请与兑换」兑换。

遇到异常时从顶部选「一键反馈」。ZIP 保存到本机，可检查其中的脱敏崩溃摘要和诊断信息，再自行发送。
