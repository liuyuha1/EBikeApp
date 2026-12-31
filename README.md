# Motinova Companion

面向 iOS 和 Android 的电助力自行车应用，基于 Expo SDK 58 和 React Native 0.88。首次打开时进入体验模式。通过「服务 → 连接与车辆」选择局域网或云端连接，输入车端服务地址。

## 骑行

- 在首页切换大灯、查看估测电量和续航，或选择助力档位后开始骑行。
- 骑行中轻触速度可暂停或继续记录，轻触档位可直接切换助力。实体仪表接管时，应用会显示仪表返回的实际档位。
- 在「我的」中设置车辆名称、里程单位、常亮、主题、山景和动效。风阻流线由 Skia 和 Reanimated 在界面线程绘制，目标刷新率为 120 Hz，实际表现取决于设备与系统设置。
- 骑行详情保存最近 50 次记录。轨迹是随里程绘制的示意图，应用不采集 GPS 坐标。体验骑行不计入总里程。

## 车辆与开发工具

「服务」提供健康诊断、电机状态和连接管理。「服务 → 开发者选项」包含链路、波形、档位、校准、探底、辨识和 OTA。连接页的「高级连接设置」也可进入链路面板。

- 实车控制需要支持 `/api/ctrl/status`、`/api/ctrl/stat`、`/api/ctrl/gear`、`/api/ctrl/light` 和 WebSocket `ctrl` 消息的车端服务。
- 速度依次采用轮速、控制器读数和电机转速估算。默认轮周长为 2198 mm，减速比为 5，可在链路面板修改。
- 手动分配示波器通道后，应用会保留该选择。开始或继续骑行时，应用会恢复骑行所需的八个通道。

运行 `npm test` 可验证协议、遥测、档位映射和体验模式。测试使用模拟请求，无需连接车辆。

---

## 方式一：30 秒在 iPhone 上直接预览（0 元、不用 Mac、永不过期）

1. 在 iPhone App Store 搜索安装免费的 **Expo Go**；
2. 确保 iPhone 和这台 Windows 电脑连在同一个 Wi-Fi；
3. 双击本目录下的 **`启动iOS预览.bat`**；
4. 用 iPhone 原生相机扫描终端里的二维码即可打开（默认进入离线演示模式；点「服务 → 连接与车辆」即可填电脑局域网 IP 如 `http://192.168.0.xxx:18082` 或直接切公网 `http://156.233.233.7`）。

## 方式二：免费云端出 120 fps 独立 iOS `.ipa` + 安卓 `.apk`（0 元、不用 Mac）

本工程已在 `app.json` 开启 `CADisableMinimumFrameDurationOnPhone: true`（解锁 iPhone ProMotion 120 Hz）及局域网/HTTP 白名单，并内置了 `.github/workflows/build-mobile.yml`：

1. 将本目录推送到你的 **GitHub 公开仓库**；
2. 打开仓库的 **Actions** 页签，等待 `Build iOS (.ipa) & Android (.apk)` 自动运行完成（约 8–12 分钟，GitHub 公开仓库 macOS 云端构建完全免费）；
3. 在产物（Artifacts）里下载：
   - **`EBikeApp-iOS-120fps-unsigned.ipa`**：在 Windows 上用免费的 **Sideloadly** 或 **SideStore**（普通免费 Apple ID）安装到 iPhone，开启满血 120 fps 独立 App；
   - **`EBikeApp-Android.apk`**：直接发到安卓手机安装。
