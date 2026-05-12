const { Jimp } = require('jimp');

async function removeWhiteBg(inputPath, outputPath, tolerance = 40) {
  const img = await Jimp.read(inputPath);
  img.scan(0, 0, img.bitmap.width, img.bitmap.height, function (x, y, idx) {
    const r = this.bitmap.data[idx + 0];
    const g = this.bitmap.data[idx + 1];
    const b = this.bitmap.data[idx + 2];
    // If pixel is close to white, make it transparent
    if (r >= 255 - tolerance && g >= 255 - tolerance && b >= 255 - tolerance) {
      this.bitmap.data[idx + 3] = 0;
    }
  });
  await img.write(outputPath);
  console.log('Done:', outputPath);
}

removeWhiteBg('pics/3.png', 'pics/3-nobg.png');
removeWhiteBg('pics/2.png', 'pics/2-nobg.png');
