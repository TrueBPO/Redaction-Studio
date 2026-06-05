export function parseJP2Spec(bytes, view, filename, fileSizeBytes) {
  const spec = {
    mode: 'L', colorspace: 17, bit_depth: 8, num_components: 1,
    dpi: [400, 400], compression_ratio: 8.0,
    quality_layers: [8.0], quality_mode: 'rates',
    source_file: filename, loaded: true, width: 0, height: 0,
  };

  let offset = 0;
  const len = bytes.length;

  while (offset < len - 8) {
    const boxLen  = view.getUint32(offset, false);
    const boxType = String.fromCharCode(bytes[offset+4], bytes[offset+5], bytes[offset+6], bytes[offset+7]);
    const contentStart = offset + 8;
    const nextOffset   = boxLen > 0 ? offset + boxLen : len;

    if (boxType === 'jp2h') parseJP2H(bytes, view, contentStart, nextOffset, spec);

    offset = nextOffset;
    if (boxLen === 0 || boxLen > len) break;
  }

  const rawBytes = spec.width * spec.height * spec.num_components;
  if (rawBytes > 0 && fileSizeBytes > 0) {
    spec.compression_ratio = parseFloat((rawBytes / fileSizeBytes).toFixed(2));
    spec.quality_layers    = [spec.compression_ratio];
  }

  return spec;
}

function parseJP2H(bytes, view, start, end, spec) {
  let i = start;
  while (i < end - 8) {
    const sLen  = view.getUint32(i, false);
    const sType = String.fromCharCode(bytes[i+4], bytes[i+5], bytes[i+6], bytes[i+7]);
    const cS    = i + 8;

    if (sType === 'ihdr' && (i + 22) <= end) {
      spec.height         = view.getUint32(cS,   false);
      spec.width          = view.getUint32(cS+4, false);
      spec.num_components = view.getUint16(cS+8, false);
      spec.bit_depth      = (bytes[cS+10] & 0x7F) + 1;
      spec.mode           = spec.num_components === 1 ? 'L' : 'RGB';
    } else if (sType === 'colr' && (i + 15) <= end) {
      if (bytes[cS] === 1) spec.colorspace = view.getUint32(cS+3, false);
    } else if (sType === 'res ') {
      let j = cS;
      while (j < i + sLen - 8) {
        const rLen  = view.getUint32(j, false);
        const rType = String.fromCharCode(bytes[j+4], bytes[j+5], bytes[j+6], bytes[j+7]);
        const rC    = j + 8;
        if ((rType === 'resd' || rType === 'resc') && (j + rLen) <= end && rLen >= 18) {
          const vn = view.getUint16(rC,   false), vd = view.getUint16(rC+2, false);
          const hn = view.getUint16(rC+4, false), hd = view.getUint16(rC+6, false);
          const ve = bytes[rC+8], he = bytes[rC+9];
          spec.dpi = [
            Math.round((vn / vd) * Math.pow(10, ve) * 0.0254),
            Math.round((hn / hd) * Math.pow(10, he) * 0.0254),
          ];
        }
        j += Math.max(rLen, 8);
      }
    }
    i += Math.max(sLen, 8);
  }
}
