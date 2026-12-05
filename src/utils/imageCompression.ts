const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

export const MAX_JOB_IMAGES = 3;

export function isSupportedImageFile(file: File): boolean {
  if (ALLOWED_IMAGE_TYPES.has(file.type.toLowerCase())) {
    return true;
  }
  const lowerName = file.name.toLowerCase();
  return (
    lowerName.endsWith('.jpg') ||
    lowerName.endsWith('.jpeg') ||
    lowerName.endsWith('.png') ||
    lowerName.endsWith('.webp')
  );
}

export const MAX_IMAGE_DATA_URL_LENGTH = 260000;

export function compressImageToDataUrl(
  file: File,
  maxDimension = 760,
  quality = 0.68
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!isSupportedImageFile(file)) {
      reject(
        new Error('Podržani formati fotografija su isključivo JPG, PNG i WEBP.')
      );
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      reject(new Error('Nije moguće učitati odabranu fotografiju.'));
    };

    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Neispravan format fotografije.'));
        return;
      }

      const img = new Image();
      img.onerror = () => {
        reject(new Error('Odabrani fajl nije validna slika.'));
      };

      img.onload = () => {
        try {
          const encodeWith = (targetMax: number, targetQuality: number): string => {
            let { width, height } = img;
            if (width > targetMax || height > targetMax) {
              if (width >= height) {
                height = Math.round((height * targetMax) / width);
                width = targetMax;
              } else {
                width = Math.round((width * targetMax) / height);
                height = targetMax;
              }
            }

            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, width);
            canvas.height = Math.max(1, height);

            const ctx = canvas.getContext('2d');
            if (!ctx) {
              return result;
            }

            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            return canvas.toDataURL('image/jpeg', targetQuality);
          };

          let compressed = encodeWith(maxDimension, quality);
          if (compressed.length > MAX_IMAGE_DATA_URL_LENGTH) {
            compressed = encodeWith(600, 0.56);
          }
          if (compressed.length > MAX_IMAGE_DATA_URL_LENGTH) {
            compressed = encodeWith(480, 0.45);
          }
          if (compressed.length > 295000) {
            reject(
              new Error(
                'Slika je prevelika čak i nakon kompresije. Izaberite manju fotografiju.'
              )
            );
            return;
          }
          resolve(compressed);
        } catch {
          reject(new Error('Obrada fotografije nije uspela. Pokušajte sa drugom slikom.'));
        }
      };

      img.src = result;
    };

    reader.readAsDataURL(file);
  });
}
