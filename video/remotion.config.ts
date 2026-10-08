import { Config } from "@remotion/cli/config";

Config.setVideoImageFormat("jpeg");
Config.setJpegQuality(92);
Config.setCodec("h264");
// YouTube re-encodes anyway; a high-quality master keeps text edges crisp after that.
Config.setCrf(16);
Config.setPixelFormat("yuv420p");
Config.setEntryPoint("src/index.ts");
// The downloaded Chrome Headless Shell (v157) crashes on this macOS ("icudtl.dat not
// found in bundle"), so render with the locally installed Chrome. Remotion runs it
// headless with its own temporary profile. Override with REMOTION_BROWSER if needed.
Config.setBrowserExecutable(
  process.env.REMOTION_BROWSER ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
);
