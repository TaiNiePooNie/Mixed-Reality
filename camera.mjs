function isRoomCamera(label) {
  return !/avatar|selfie|virtual/i.test(label) &&
    /passthrough|environment|outward|\b(back|rear|left|right)\b/i.test(label);
}

export async function openRoomCamera(media) {
  const request = video => media.getUserMedia({video, audio: false});
  try {
    return await request({facingMode: {exact: 'environment'}});
  } catch (error) {
    if (!['OverconstrainedError', 'NotFoundError'].includes(error.name)) throw error;
  }

  // Site consent can reveal labels and device IDs hidden before the first stream.
  const provisional = await request({facingMode: {ideal: 'environment'}});
  let keep = false;
  let candidates;
  try {
    const [track] = provisional.getVideoTracks();
    if (track && (track.getSettings().facingMode === 'environment' || isRoomCamera(track.label))) {
      keep = true;
      return provisional;
    }
    const devices = await media.enumerateDevices();
    const cameras = devices.filter(device => device.kind === 'videoinput');
    candidates = cameras.filter(device => device.deviceId && isRoomCamera(device.label));
    if (!candidates.length) {
      const labels = cameras.map(device => device.label || 'unnamed').join(', ');
      throw Error('No identifiable room camera exposed. Browser lists ' + (labels || 'no video inputs') + '.');
    }
  } finally {
    if (!keep) provisional.getTracks().forEach(track => track.stop());
  }
  let failure;
  for (const camera of candidates) {
    try {
      return await request({deviceId: {exact: camera.deviceId}});
    } catch (error) {
      if (error.name === 'NotAllowedError' || error.name === 'SecurityError') throw error;
      failure = error;
    }
  }
  throw failure;
}
