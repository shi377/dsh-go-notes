# 便签 · dsh-go-notes

> 需要 App 本体？→ **[DSH Go 仓库](https://github.com/ccch1mneyyy/dsh-Go)**（dsh-go — DeepSeek Harness 装进口袋）

给 [DSH Go](https://github.com/ccch1mneyyy/dsh-Go) 手机 App 的原生小插件：把输入框里写好的一段话一键存成便签，随时翻出来、复制、导出、导入。

聊天记录会长，便签不会。适合存「待会儿要问的事」「这段提示词先留着」「临时抄的报错」。

> 用**网页版**或 **DSH Desktop**？那是另一个插件：[dsh-rightbar-notes](https://github.com/shi377/dsh-rightbar-notes)，在右侧栏提供同样的便签，导出/导入格式相通。

## 功能

- **存便签**：输入框上方的胶囊，把当前输入框文字存成一条便签（不会发送，不会清空输入框）
- **便签本**：汇总**所有对话**的便签，新的在上面；点某一条直接复制
- **导出全部**：汇总成一个 txt 写到手机 `下载/DSH-Go/`，同时复制到剪贴板
- **导入便签**：从剪贴板读回，按 `---` 分隔（没有就按行拆）存进便签本
- **清空全部**：连点两次才生效，防误删

导出和导入用同一种纯文本格式，一条一段、中间一行 `---`，所以在别的设备或别的工具里编辑后还能导回来。

## 安装

先确认手机上的 DSH Go 已经装好、引擎初始化完成（终端里 `dsh` 能跑）。

**从 npm：**（尚未发布 —— 命令先放在这儿，发到 npm 之后删掉这段说明）

> ⚠️ 这个包还没发到 npm，下面这条命令现在会失败。请先用下面的 Release 或本地目录安装。

```sh
dsh plugin --profile web add dsh-go-notes
```

**从 Release 里的 tgz：**

```sh
dsh plugin --profile web add <tgz 直链>
```

**从本地目录：**

```sh
dsh plugin --profile web add /path/to/dsh-go-notes
```

装完回到对话页，输入框上方应该出现「存便签」「便签本」。没看到就去 App 的「引擎」页重启一次引擎。

## 用在哪儿

| 位置 | 入口 |
|---|---|
| 输入框上方 | 「存便签」保存当前输入、「便签本」打开面板 |
| 输入框加号 | 「导入便签」 |
| 对话详情页「插件」页签 | 「便签」面板 |
| 全部功能 | 「便签」面板 |
| 右侧栏「信息」 | 「便签本」 |

## 数据存在哪

插件目录下的 `data/notes.json`，按对话 id 分组：

```json
{ "<sessionId>": [{ "id": "...", "text": "...", "at": "2026-12-09T01:53:00.855Z" }] }
```

只在本机，不上传。删掉这个文件就等于清空（面板里的「清空全部」只清内容，不删文件）。换手机时把这个目录一起拷走即可。

## 权限

- 读**输入框文字**：只在你点「存便签」的那一刻读取，用来存成便签
- 读**剪贴板**：只在你点「导入便签」的那一刻读取
- 写**手机存储**：只在你点「导出全部」时，写一个 `notes-*.txt` 到 `下载/DSH-Go/`

App 第一次用到时会弹一次授权，可以拒绝，拒绝后对应功能不可用，其余功能照常。

## 卸载

```sh
dsh plugin --profile web remove dsh-go-notes
```

再删掉插件目录。`data/notes.json` 不会自动删，想留着就留着。

## 开发

它是一个普通的 npm 包：`package.json` 里的 `dshGo` 声明 App 里出现什么，`index.js` 在引擎里处理点按、推数据。App 只画声明和 JSON 视图，不执行插件代码。

```sh
node ~/.dsh/skills/dsh-go-plugin/kit/bin/check.mjs . --load
```

检查器会校验清单、处理函数和面板视图。

---

## English

Native plugin for the DSH Go mobile app: save the composer text as a note with one tap, then browse, copy, export and import notes.

> On the **web GUI** or **DSH Desktop**? Use [dsh-rightbar-notes](https://github.com/shi377/dsh-rightbar-notes) instead — a right-sidebar panel with the same export/import format.

- **Save**: the capsule above the composer stores the current composer text as a note (never sends it).
- **Notes**: every conversation's notes in one list, newest first; tap one to copy.
- **Export**: writes `notes-<date>.txt` to `Download/DSH-Go/` and copies the same text.
- **Import**: reads the clipboard, splitting on `---` (one note per line otherwise).
- **Clear**: two taps, so a stray tap cannot wipe anything.

Install from the release tarball — `dsh plugin --profile web add https://github.com/shi377/dsh-go-notes/releases/download/v1.0.0/dsh-go-notes-1.0.0.tgz` — then restart the engine from the app's Engine page. Not on npm yet.

Data lives in `data/notes.json` inside the plugin directory and never leaves the device.

MIT licensed.
