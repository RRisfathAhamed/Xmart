const sharp = require("sharp");
async function run() {
  for (let n = 1; n <= 5; n++) {
    const src = sharp("C:/Users/trans/Downloads/Home/" + n + ".png");
    console.log(n, (await src.metadata()).width);
    function crop(id, left, top, width, height) {
      return src
        .clone()
        .extract({ left, top, width, height })
        .webp({ quality: 98 })
        .toFile("public/" + id + ".webp");
    }
    if (n === 1) {
      await crop("logo", 83, 18, 116, 32);
      await crop("hero", 604, 68, 761, 360);
      for (let i = 0; i < 9; i++)
        await crop("c" + i, 86 + Math.round(136.8 * i), 522, 98, 78);
      for (let i = 0; i < 8; i++)
        await crop("b" + i, 83 + Math.round(153.5 * i), 2536, 125, 45);
      await crop("glass", 411, 775, 220, 203);
      await crop("display", 736, 774, 196, 202);
      await crop("battery", 1070, 764, 164, 210);
      await crop("audio", 307, 2234, 370, 191);
      await crop("power", 950, 2235, 344, 189);
    }
    if (n === 2) {
      await crop("iphone", 237, 216, 358, 443);
      await crop("overview", 682, 816, 615, 182);
      await crop("side", 85, 282, 51, 81);
      await crop("case", 370, 1159, 54, 94);
      await crop("adapter", 607, 1161, 62, 90);
      await crop("cable", 845, 1163, 69, 90);
    }
    if (n === 3)
      for (let i = 0; i < 4; i++)
        await crop("phone" + i, 398 + Math.round(i * 246), 1298, 126, 140);
    if (n === 4) await crop("partner", 249, 280, 411, 378);
    if (n === 5) await crop("account", 613, 76, 731, 130);
  }
}
run();
