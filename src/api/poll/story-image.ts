import { createCanvas, loadImage } from '@napi-rs/canvas';
import { toBuffer } from 'qrcode';

import type { Candidate } from '../../../shared/types';

export async function renderStory(candidate: Candidate, invitationUrl: string) {
  const width = 1080;
  const height = 1920;
  const canvas = createCanvas(width, height);
  const drawing = canvas.getContext('2d');

  drawing.fillStyle = '#1b1b1d';
  drawing.fillRect(0, 0, width, height);

  drawing.fillStyle = '#39245e';
  drawing.save();
  drawing.translate(width / 2, 0);
  drawing.rotate(0.35);
  drawing.fillRect(335, -355, 480, 615);
  drawing.fillRect(-960, 1625, 540, 420);
  drawing.restore();

  const drawBand = (y: number) => {
    for (let x = 0; x < width; x += 72) {
      drawing.fillStyle = '#d6293e';
      drawing.fillRect(x + 32, y, 8, 40);
      drawing.fillRect(x + 16, y + 16, 40, 8);
      drawing.fillStyle = '#fff';
      drawing.fillRect(x + 32, y + 16, 8, 8);
      drawing.fillRect(x + 12, y + 4, 6, 6);
      drawing.fillRect(x + 52, y + 30, 6, 6);
    }
  };
  drawBand(108);
  drawBand(height - 148);

  drawing.textAlign = 'center';
  drawing.fillStyle = '#fff';
  drawing.font = 'bold 42px sans-serif';
  drawing.fillText('d.youth ✶ Різдво', width / 2, 312);

  drawing.fillStyle = '#a06bff';
  drawing.font = 'bold 44px sans-serif';
  drawing.fillText('ГОЛОСУЙТЕ ЗА МЕНЕ', width / 2, 472);

  drawing.fillStyle = '#ffd66b';
  drawing.font = 'bold 94px sans-serif';
  drawing.fillText(candidate.firstName, width / 2, 600, 860);
  drawing.fillText(candidate.lastName, width / 2, 707, 860);

  const qr = await loadImage(await toBuffer(invitationUrl, { width: 620, margin: 4, errorCorrectionLevel: 'M' }));
  drawing.fillStyle = '#fff';
  drawing.beginPath();
  drawing.roundRect(192, 782, 696, 696, 40);
  drawing.fill();
  drawing.drawImage(qr, 230, 820);

  drawing.fillStyle = '#fff';
  drawing.font = 'bold 46px sans-serif';
  drawing.fillText('Скануй і голосуй', width / 2, 1574);
  const link = new URL(invitationUrl);
  drawing.fillStyle = '#cfcbd6';
  drawing.font = '30px monospace';
  drawing.fillText(link.origin + link.pathname, width / 2, 1634, 940);
  drawing.fillText(link.search, width / 2, 1676, 940);

  return canvas.encode('png');
}
