# 第三方组件

- Three.js 0.180.0。两种发行版都打包了运行时。MIT 许可见 Three.txt 和各自 HTML 文件中的原文。https://github.com/mrdoob/three.js
- 网页版使用 tesseract.js-core 6.1.2 的 SIMD LSTM JavaScript 和 WebAssembly 文件，内含 Tesseract OCR。Apache 2.0 许可见 Apache-2.0.txt。https://github.com/naptha/tesseract.js-core 和 https://github.com/tesseract-ocr/tesseract
- 内置的 Tesseract 使用 Leptonica。二进制再分发声明见 Leptonica.txt。https://github.com/DanBloomberg/leptonica
- 网页版包含来自 tesseract-ocr/tessdata 的 chi_sim 4.0.0 简体中文语言数据。构建过程中解压，并仅保留 LSTM 所需的数据和元信息，未重新训练。上游 Apache 2.0 许可见 Apache-2.0.txt。https://github.com/tesseract-ocr/tessdata
- 语言数据通过 @tesseract.js-data/chi_sim 1.0.0 的 npm 包取得。该包标示为 MIT，作者和贡献者包括 Balearica 与 Jerome Wu，见 Tessdata-MIT.txt。https://github.com/naptha/tessdata
- Mac 版使用系统内置的 Vision、ScreenCaptureKit 和 WebKit，没有另行附带这些系统框架。esbuild 和 @napi-rs/canvas 仅用于开发、测试和构建。
- Mac 版可调用用户本机已安装的跑操团语音环境。发行包不包含跑操团的模型、个人声线或参考音频。可选的 DeepSeek 在线问答使用用户自行配置的密钥，默认关闭。
- 角色正面比例和颜色来自委托人指定的两张本机图片，源码仅包含建模参数。原图和角色的权利归各自权利人。上述开源软件许可不涉及角色、平台商标或任何直播授权。
