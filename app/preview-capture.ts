type ElementCapture = Window & {
  RestrictionTarget?: { fromElement(element: Element): Promise<object> };
};

export async function capturePreview(frame: HTMLIFrameElement, name: string) {
  const restriction = (window as ElementCapture).RestrictionTarget;
  const media = navigator.mediaDevices;
  if (!restriction || !media?.getDisplayMedia)
    throw Error("Tento prohlížeč neumí bezpečně zachytit samotný náhled. Přilož vlastní snímek přes sponku.");

  // Invoke the chooser in the click's user activation. Pixels are only read
  // after Chromium has restricted the self-capture track to the exact frame.
  const stream = await media.getDisplayMedia({
    audio: false,
    video: true,
    preferCurrentTab: true,
    selfBrowserSurface: "include",
    monitorTypeSurfaces: "exclude",
  } as DisplayMediaStreamOptions);
  const video = document.createElement("video");
  try {
    const track = stream.getVideoTracks()[0] as MediaStreamTrack & {
      restrictTo?(target: object): Promise<void>;
    };
    if (!track?.restrictTo || track.getSettings().displaySurface !== "browser")
      throw Error("Vyber aktuální kartu VibeDesku. Celé okno ani plocha se nezachytí.");
    const target = await restriction.fromElement(frame);
    await track.restrictTo(target);
    video.muted = true;
    video.srcObject = stream;
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(Error("Náhled neposkytl snímek. Zkus ho zobrazit celý a opakovat zachycení.")), 4500);
      video.requestVideoFrameCallback(() => {
        clearTimeout(timer);
        resolve();
      });
      void video.play().catch((error) => {
        clearTimeout(timer);
        reject(error);
      });
    });
    if (!frame.isConnected || !video.videoWidth || !video.videoHeight)
      throw Error("Náhled se během zachycení zavřel.");
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1200 / video.videoWidth, 1200 / video.videoHeight);
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw Error("Snímek náhledu se nepodařilo připravit.");
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    if (!blob) throw Error("Snímek náhledu se nepodařilo uložit.");
    return new File([blob], name + ".jpg", { type: "image/jpeg" });
  } finally {
    stream.getTracks().forEach((track) => track.stop());
    video.pause();
    video.srcObject = null;
  }
}
