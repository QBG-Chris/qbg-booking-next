import { expect, test, type Page } from "@playwright/test";

async function chooseService(page: Page, navigate = true) {
  if (navigate) await page.goto("/book/jane-doe");
  await expect(page.getByRole("heading", { name: "Choose your service" }).first()).toBeVisible();
  await expect(page.getByText("Demo preview", { exact: false }).first()).toBeVisible();
  await page.getByRole("radio", { name: "Signature haircut", exact: true }).check();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
}
async function chooseDate(page: Page) {
  const tomorrow = await page.evaluate(() => {
    const day = new Date();
    day.setDate(day.getDate() + 1);
    return day.toLocaleDateString("en-US");
  });
  const day = page.locator(`button[data-day="${tomorrow}"]`).first();
  if (!(await day.count())) await page.getByRole("button", { name: /next month/i }).click();
  await day.click();
}
async function reachDetails(page: Page) {
  await chooseService(page);
  await chooseDate(page);
  await expect(page.getByRole("radio", { name: "9:00 AM", exact: true })).toHaveCount(0);
  await expect(page.getByRole("radio", { name: "9:30 AM", exact: true })).toHaveCount(0);
  await page.getByRole("radio", { name: "10:00 AM", exact: true }).check();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
}
async function fillDetails(page: Page) {
  await page.getByLabel("First name").fill("Alex");
  await page.getByLabel("Last name").fill("Smith");
  await page.getByRole("textbox", { name: "Email", exact: true }).fill("alex@example.com");
  await page.getByLabel("Phone number").fill("+1 (555) 123-4567");
  await page.getByLabel("Anything else?").fill("A little shorter, please.");
}

const photo = {
  name: "hair-inspo.png",
  mimeType: "image/png",
  buffer: Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jYl0AAAAASUVORK5CYII=",
    "base64",
  ),
};

test("stylist schedule blocks remove every overlapping service time", async ({ page }) => {
  await chooseService(page);
  await chooseDate(page);
  await expect(page.getByRole("radio", { name: "11:00 AM", exact: true })).toBeVisible();
  for (const name of ["11:30 AM", "12:00 PM", "12:30 PM"]) {
    await expect(page.getByRole("radio", { name, exact: true })).toHaveCount(0);
  }
  await expect(page.getByRole("radio", { name: "1:00 PM", exact: true })).toBeVisible();
});

test("phone formatting supports typing, pasting, editing, and clearing", async ({ page }) => {
  await reachDetails(page);
  await expect(page.getByRole("heading", { name: "A few details about you" })).toBeFocused();
  const phone = page.getByLabel("Phone number");
  await phone.pressSequentially("555");
  await expect(phone).toHaveValue("(555");
  await phone.pressSequentially("1234567");
  await expect(phone).toHaveValue("(555) 123-4567");
  await phone.press("Backspace");
  await expect(phone).toHaveValue("(555) 123-456");

  await phone.fill("5551234567");
  await phone.evaluate((element: HTMLInputElement) => element.setSelectionRange(9, 9));
  await phone.press("Backspace");
  await expect(phone).toHaveValue("(555) 124-567");
  await phone.press("3");
  await expect(phone).toHaveValue("(555) 123-4567");
  await phone.evaluate((element: HTMLInputElement) => element.setSelectionRange(9, 9));
  await phone.press("Delete");
  await expect(phone).toHaveValue("(555) 123-567");

  await phone.fill("+1 5551234567");
  await expect(phone).toHaveValue("+1 (555) 123-4567");
  await phone.fill("15551234567");
  await expect(phone).toHaveValue("+1 (555) 123-4567");
  await phone.fill("");
  await expect(phone).toHaveValue("");
  await fillDetails(page);
  await page.getByRole("button", { name: "Review booking" }).click();
  await expect(page.getByText("+1 (555) 123-4567", { exact: true })).toBeVisible();
});

test("selfies offer files and camera capture, and release the camera on capture or cancel", async ({
  page,
}) => {
  // Supply a synthetic video stream without accessing the machine's camera.
  await page.addInitScript(() => {
    const streams: MediaStream[] = [];
    Object.assign(window, { selfieTestStreams: streams });
    navigator.mediaDevices.getUserMedia = async () => {
      const canvas = document.createElement("canvas");
      canvas.width = 640;
      canvas.height = 480;
      const context = canvas.getContext("2d")!;
      context.fillStyle = "#956b50";
      context.fillRect(0, 0, canvas.width, canvas.height);
      const stream = canvas.captureStream();
      streams.push(stream);
      return stream;
    };
  });
  const cameraStates = () =>
    page.evaluate(() =>
      (window as unknown as { selfieTestStreams: MediaStream[] }).selfieTestStreams.map(
        (stream) => stream.getVideoTracks()[0].readyState,
      ),
    );
  const camerasStopped = async () => (await cameraStates()).every((state) => state === "ended");
  await reachDetails(page);
  await fillDetails(page);
  await expect.poll(cameraStates).toEqual([]);
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Choose selfie file", exact: true }).click();
  await (await chooser).setFiles({ ...photo, name: "selfie.png" });
  await expect(page.getByAltText("Selfie preview")).toBeVisible();
  await expect.poll(cameraStates).toEqual([]);

  await page.getByRole("button", { name: "Retake selfie photo" }).click();
  await expect(page.getByRole("button", { name: "Capture photo", exact: true })).toBeEnabled();
  await expect.poll(cameraStates).toContain("live");
  await page.getByRole("button", { name: "Cancel camera" }).click();
  await expect.poll(camerasStopped).toBe(true);
  await expect(page.getByText("selfie.png", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Retake selfie photo" })).toBeFocused();

  await page.getByRole("button", { name: "Retake selfie photo" }).click();
  await expect(page.getByRole("button", { name: "Capture photo", exact: true })).toBeEnabled();
  await page.screenshot({ path: test.info().outputPath("selfie-camera.png"), fullPage: true });
  await page.getByRole("button", { name: "Capture photo", exact: true }).click();
  await expect(page.getByAltText("Selfie preview")).toBeVisible();
  await expect(page.getByText(/^selfie-\d+\.jpg$/)).toBeVisible();
  await expect.poll(camerasStopped).toBe(true);
  await page.getByRole("button", { name: "Retake selfie photo" }).click();
  await expect(page.getByRole("button", { name: "Capture photo", exact: true })).toBeEnabled();
  await expect.poll(cameraStates).toContain("live");
  await page.getByRole("button", { name: "Review booking" }).click();
  await expect.poll(camerasStopped).toBe(true);
  await expect(page.getByAltText("Selfie preview")).toBeVisible();
  await page.getByRole("checkbox", { name: "Consent to SMS communications" }).check();
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await expect(page.getByText("Booking requested", { exact: true })).toBeVisible();
  await expect(page.getByText("Selfie", { exact: true })).toBeVisible();
});

test("denied camera access offers file selection", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException("Permission denied", "NotAllowedError");
    };
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await reachDetails(page);
  await page.getByRole("button", { name: "Take selfie photo", exact: true }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Camera access was blocked" }),
  ).toBeVisible();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Choose file instead" }).click();
  await (await chooser).setFiles({ ...photo, name: "selfie.png" });
  await expect(page.getByAltText("Selfie preview")).toBeVisible();
  await expect(page.getByRole("group", { name: "Take a selfie" })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});

test("optional photos validate, preview, replace, remove, and survive step changes", async ({
  page,
}) => {
  await reachDetails(page);
  await fillDetails(page);
  await page.getByLabel("Upload inspo photo", { exact: true }).setInputFiles({
    name: "notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("not an image"),
  });
  await expect(page.getByRole("alert").filter({ hasText: "Choose a JPG" })).toBeVisible();
  await page
    .getByLabel("Upload inspo photo", { exact: true })
    .setInputFiles({ ...photo, buffer: Buffer.alloc(4 * 1024 * 1024 + 1) });
  await expect(page.getByRole("alert").filter({ hasText: "couldn’t be opened" })).toBeVisible();
  await page.getByLabel("Upload inspo photo", { exact: true }).setInputFiles(photo);
  await expect(page.getByAltText("Inspo photo preview")).toBeVisible();
  await page
    .getByLabel("Upload inspo photo", { exact: true })
    .setInputFiles({ ...photo, name: "new-inspo.png" });
  await expect(page.getByText("new-inspo.png", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Replace inspo photo" })).toBeVisible();
  await page.getByRole("button", { name: "Remove inspo photo" }).click();
  await expect(page.getByAltText("Inspo photo preview")).toHaveCount(0);
  await page.getByLabel("Upload inspo photo", { exact: true }).setInputFiles(photo);
  // Exercise drag and drop for the other optional photo.
  const transfer = await page.evaluateHandle((base64) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const data = new DataTransfer();
    data.items.add(new File([bytes], "my-selfie.png", { type: "image/png" }));
    return data;
  }, photo.buffer.toString("base64"));
  await page
    .getByLabel("Upload selfie", { exact: true })
    .locator("..")
    .dispatchEvent("drop", { dataTransfer: transfer });
  await expect(page.getByAltText("Selfie preview")).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("photos-selected.png"), fullPage: true });
  await page.getByRole("button", { name: "Review booking" }).click();
  await expect(page.getByAltText("Inspo photo preview")).toBeVisible();
  await expect(page.getByAltText("Selfie preview")).toBeVisible();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(page.getByText("hair-inspo.png", { exact: true })).toBeVisible();
  await expect(page.getByText("my-selfie.png", { exact: true })).toBeVisible();

  let bookings = 0;
  let inspoUploads = 0;
  let selfieUploads = 0;
  page.on("request", (request) => {
    if (request.url().endsWith("/api/bookings")) bookings++;
  });
  await page.route("**/api/bookings/*/images", async (route) => {
    const isSelfie = route.request().postDataBuffer()!.includes(Buffer.from("\r\nselfie\r\n"));
    if (isSelfie) selfieUploads++;
    else inspoUploads++;
    if (isSelfie && selfieUploads === 1)
      await route.fulfill({ status: 503, json: { error: "Upload failed. Please retry." } });
    else await route.continue();
  });
  await page.getByRole("button", { name: "Review booking" }).click();
  await page.getByRole("checkbox", { name: "Consent to SMS communications" }).check();
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await expect(
    page.getByText("Your booking is requested. Let’s finish your photos."),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Retry photos", exact: true }).click();
  await expect(page.getByText("Booking requested", { exact: true })).toBeVisible();
  await expect(page.getByText("Inspo photo · Selfie", { exact: true })).toBeVisible();
  expect({ bookings, inspoUploads, selfieUploads }).toEqual({
    bookings: 1,
    inspoUploads: 1,
    selfieUploads: 2,
  });
  await page.reload();
  await expect(page.getByText("Inspo photo · Selfie", { exact: true })).toBeVisible();
});

/** What a phone writes in a photo it took on its side: which way is up, and where it was. */
function withCameraDetails(jpeg: Buffer) {
  const tiff = Buffer.alloc(56);
  tiff.write("II*\0", 0, "latin1");
  tiff.writeUInt32LE(8, 4);
  tiff.writeUInt16LE(2, 8);
  // Orientation 6: turn it a quarter clockwise.
  tiff.writeUInt16LE(0x0112, 10);
  tiff.writeUInt16LE(3, 12);
  tiff.writeUInt32LE(1, 14);
  tiff.writeUInt16LE(6, 18);
  // A GPS section with a latitude reference.
  tiff.writeUInt16LE(0x8825, 22);
  tiff.writeUInt16LE(4, 24);
  tiff.writeUInt32LE(1, 26);
  tiff.writeUInt32LE(38, 30);
  tiff.writeUInt16LE(1, 38);
  tiff.writeUInt16LE(1, 40);
  tiff.writeUInt16LE(2, 42);
  tiff.writeUInt32LE(2, 44);
  tiff.write("N\0", 48, "latin1");
  const body = Buffer.concat([Buffer.from("Exif\0\0", "latin1"), tiff]);
  const marker = Buffer.from([0xff, 0xe1, 0, 0]);
  marker.writeUInt16BE(body.length + 2, 2);
  return Buffer.concat([jpeg.subarray(0, 2), marker, body, jpeg.subarray(2)]);
}

/** Sends the booking, and returns the photo and type it was sent with. */
async function sendAndCatchPhoto(page: Page) {
  let sent: Buffer | undefined;
  let status = 0;
  await page.route("**/api/bookings/*/images", async (route) => {
    sent = route.request().postDataBuffer()!;
    const response = await route.fetch();
    status = response.status();
    await route.fulfill({ response });
  });
  await page.getByRole("button", { name: "Review booking" }).click();
  await expect(page.getByAltText("Inspo photo preview")).toBeVisible();
  await page.getByRole("checkbox", { name: "Consent to SMS communications" }).check();
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await expect(page.getByText("Booking requested", { exact: true })).toBeVisible();
  expect(status).toBe(201);
  const header = sent!.indexOf('name="file"');
  const start = sent!.indexOf("\r\n\r\n", header) + 4;
  const type = sent!
    .subarray(header, start)
    .toString()
    .match(/Content-Type: (\S+)/)?.[1];
  return { type, bytes: sent!.subarray(start, sent!.indexOf("\r\n--", start)) };
}

test("a large phone photo is made smaller, turned upright, and sent without its location", async ({
  page,
}) => {
  // Opening the photo waits for the test, so there's time to see the form wait too.
  await page.addInitScript(() => {
    const decode = HTMLImageElement.prototype.decode;
    const opened = new Promise<void>((resolve) => {
      (window as unknown as { openPhoto: () => void }).openPhoto = resolve;
    });
    HTMLImageElement.prototype.decode = async function () {
      await opened;
      return decode.call(this);
    };
  });
  await reachDetails(page);
  await fillDetails(page);
  // 12 megapixels with as much detail as a photo of hair, and red in the corner that ends up on
  // the top right.
  const base64 = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 4032;
    canvas.height = 3024;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#4a2f22";
    context.fillRect(0, 0, 4032, 3024);
    for (let i = 0; i < 20000; i++) {
      context.strokeStyle = `hsl(${25 + (i % 15)} 50% ${20 + ((i * 37) % 60)}%)`;
      context.lineWidth = 1 + (i % 3);
      context.beginPath();
      const x = (i * 7919) % 4032;
      context.moveTo(x, 0);
      context.bezierCurveTo(x + 90, 1000, x - 90, 2000, x + ((i * 31) % 60), 3024);
      context.stroke();
    }
    context.fillStyle = "#f00";
    context.fillRect(0, 0, 800, 800);
    const blob = await new Promise<Blob>((done) =>
      canvas.toBlob((blob) => done(blob!), "image/jpeg", 0.97),
    );
    return new Promise<string>((done) => {
      const reader = new FileReader();
      reader.onload = () => done((reader.result as string).split(",")[1]);
      reader.readAsDataURL(blob);
    });
  });
  const original = withCameraDetails(Buffer.from(base64, "base64"));
  expect(original.length).toBeGreaterThan(4 * 1024 * 1024);

  await page
    .getByLabel("Upload inspo photo", { exact: true })
    .setInputFiles({ name: "IMG_1.JPG", mimeType: "image/jpeg", buffer: original });
  // Review waits until it's ready, rather than leave it out.
  await expect(page.getByText("Preparing your photo…")).toBeVisible();
  await expect(page.getByRole("button", { name: "Review booking" })).toBeDisabled();
  await page.screenshot({ path: test.info().outputPath("preparing.png"), fullPage: true });
  await page.evaluate(() => (window as unknown as { openPhoto: () => void }).openPhoto());
  await expect(page.getByText("IMG_1.JPG", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Review booking" })).toBeEnabled();

  const sent = await sendAndCatchPhoto(page);
  test.info().annotations.push({
    type: "size",
    description: `${original.length} bytes became ${sent.bytes.length}`,
  });
  expect(sent.type).toBe("image/jpeg");
  expect(sent.bytes.length).toBeLessThan(original.length / 2);
  expect(original.includes("Exif")).toBe(true);
  expect(sent.bytes.includes("Exif")).toBe(false);
  const picture = await page.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/jpeg;base64,${base64}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0);
    const isRed = (x: number, y: number) => {
      const [red, green, blue] = context.getImageData(x, y, 1, 1).data;
      return red > 220 && green < 40 && blue < 40;
    };
    const { width, height } = canvas;
    return { width, height, topLeft: isRed(50, 50), topRight: isRed(width - 50, 50) };
  }, sent.bytes.toString("base64"));
  expect(picture).toEqual({ width: 2400, height: 3200, topLeft: false, topRight: true });
});

test("a photo is sent as it is when the browser hides what pages draw", async ({ page }) => {
  await page.addInitScript(() => {
    CanvasRenderingContext2D.prototype.getImageData = () =>
      new ImageData(new Uint8ClampedArray([12, 200, 7, 255]), 1, 1);
  });
  await reachDetails(page);
  await fillDetails(page);
  await page.getByLabel("Upload inspo photo", { exact: true }).setInputFiles(photo);
  const sent = await sendAndCatchPhoto(page);
  expect(sent.type).toBe("image/png");
  expect(sent.bytes.equals(photo.buffer)).toBe(true);
});

test("one optional selfie can be attached on its own", async ({ page }) => {
  await reachDetails(page);
  await fillDetails(page);
  await page
    .getByLabel("Upload selfie", { exact: true })
    .setInputFiles({ ...photo, name: "selfie.png" });
  await page.getByRole("button", { name: "Review booking" }).click();
  await page.getByRole("checkbox", { name: "Consent to SMS communications" }).check();
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await expect(page.getByText("Booking requested", { exact: true })).toBeVisible();
  await expect(page.getByText("Selfie", { exact: true })).toBeVisible();
  await expect(page.getByText("Inspo photo", { exact: true })).toHaveCount(0);
});

test("failed optional photos can be skipped after the appointment is requested", async ({
  page,
}) => {
  await reachDetails(page);
  await fillDetails(page);
  await page.getByLabel("Upload inspo photo", { exact: true }).setInputFiles(photo);
  await page.route("**/api/bookings/*/images", (route) =>
    route.fulfill({ status: 503, json: { error: "Please retry." } }),
  );
  await page.getByRole("button", { name: "Review booking" }).click();
  await page.getByRole("checkbox", { name: "Consent to SMS communications" }).check();
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await page.getByRole("button", { name: "Continue without remaining photos" }).click();
  await expect(page.getByText("Booking requested", { exact: true })).toBeVisible();
  await expect(page.getByText("Photos attached", { exact: true })).toHaveCount(0);
});

test("lookup, profile, query slug, and missing stylist", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await page.getByRole("button", { name: "Find my stylist" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Enter a booking name" })).toBeVisible();
  await page.getByLabel("Stylist booking name").fill("Jane-Doe");
  await page.getByRole("button", { name: "Find my stylist" }).click();
  await expect(page.getByRole("heading", { name: "Jane Doe" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Book an appointment" })).toBeVisible();
  await page.goto("/?slug=jane-doe");
  await expect(page).toHaveURL(/\/jane-doe$/);
  await page.goto("/unknown-stylist");
  await expect(page.getByRole("heading", { name: "Stylist not found" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("full request retains details, requires consent, retries, and survives confirmation refresh", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/book/jane-doe");
  await expect(page.getByRole("button", { name: "Continue", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Color", exact: true }).click();
  await expect(page.getByRole("radio", { name: "Signature haircut", exact: true })).toHaveCount(0);
  await page.getByRole("radio", { name: "Lived-in color", exact: true }).check();
  await page.getByRole("button", { name: "All", exact: true }).click();
  await expect(page.getByRole("radio", { name: "Lived-in color", exact: true })).toBeChecked();
  await reachDetails(page);
  await page.getByRole("button", { name: "Review booking" }).click();
  await expect(page.getByText("Please enter a valid 10-digit US phone number.")).toBeVisible();
  await fillDetails(page);
  await page.getByRole("button", { name: "Review booking" }).click();
  await expect(page.getByRole("button", { name: "Confirm booking" })).toBeDisabled();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(page.getByLabel("First name")).toHaveValue("Alex");
  await page.getByRole("button", { name: "Review booking" }).click();
  await page.getByRole("checkbox", { name: "Consent to SMS communications" }).check();
  const failedKeys: string[] = [];
  await page.route(
    "**/api/bookings",
    (route) => {
      failedKeys.push(route.request().postDataJSON().requestKey);
      return route.fulfill({ status: 503, json: { error: "Please try again." } });
    },
    { times: 1 },
  );
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await expect(page.getByText("Your request couldn’t be sent")).toBeVisible();
  const response = page.waitForResponse(
    (response) => response.url().endsWith("/api/bookings") && response.status() === 201,
  );
  await page.getByRole("button", { name: "Confirm booking" }).click();
  const sent = await response;
  // A retry repeats the same request key, so the database can't save it twice.
  expect(failedKeys).toEqual([sent.request().postDataJSON().requestKey]);
  expect(failedKeys[0]).toMatch(/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/);
  const receipt = await sent.json();
  expect(receipt.id).toBe(`demo-${failedKeys[0]}`);
  expect(receipt.booking).toMatchObject({
    stylist_slug: "jane-doe",
    appointment_start_time: "10:00",
    appointment_end_time: "11:00",
    price: 85,
    status: "requested",
    client_phone: "+15551234567",
    is_online_booking: true,
  });
  await expect(page.getByText("Booking requested", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Booking requested", { exact: true })).toBeVisible();
  // Updates only go out by text.
  await expect(page.getByText("Updates by text to")).toBeVisible();
  await expect(page.getByText("+1 (555) 123-4567", { exact: true })).toBeVisible();
  await expect(page.getByText("alex@example.com")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("request keys repeat only for retries of an unchanged request", async ({ page }) => {
  const keys: string[] = [];
  const replies = [
    {
      status: 409,
      json: { error: "That time is no longer available. Please choose another time." },
    },
    { status: 503, json: { error: "Please try again." } },
    { status: 503, json: { error: "Please try again." } },
    { status: 503, json: { error: "Please try again." } },
  ];
  await page.route("**/api/bookings", (route) => {
    keys.push(route.request().postDataJSON().requestKey);
    return route.fulfill(replies[keys.length - 1]);
  });
  await reachDetails(page);
  await fillDetails(page);
  await page.getByRole("button", { name: "Review booking" }).click();
  const consent = page.getByRole("checkbox", { name: "Consent to SMS communications" });
  const confirm = page.getByRole("button", { name: "Confirm booking" });
  await consent.check();
  for (let attempt = 1; attempt <= 3; attempt++) {
    await confirm.click();
    await expect.poll(() => keys.length).toBe(attempt);
    await expect(confirm).toBeEnabled();
  }
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("button", { name: "Review booking" }).click();
  await consent.check();
  await confirm.click();
  await expect.poll(() => keys.length).toBe(4);
  const [rejected, failed, retried, edited] = keys;
  // A rejected request needs changes; a failed one may be saved, so its retry repeats the key.
  expect(failed).not.toBe(rejected);
  expect(retried).toBe(failed);
  expect(edited).not.toBe(retried);
  expect(new Set(keys).size).toBe(3);
});

test("availability errors fail closed and can be retried", async ({ page }) => {
  await page.route(
    "**/api/stylists/*/availability?*",
    (route) => route.fulfill({ status: 503, json: { error: "Please try again." } }),
    { times: 1 },
  );
  await chooseService(page);
  await chooseDate(page);
  await expect(page.getByText("Availability couldn’t be loaded")).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Try again", exact: true }).click();
  await expect(page.getByRole("radio", { name: "10:00 AM", exact: true })).toBeVisible();
});

test("stale responses cannot replace the newly selected date", async ({ page }) => {
  let calls = 0;
  await page.route("**/api/stylists/*/availability?*", async (route) => {
    calls++;
    if (calls === 1) {
      await new Promise((resolve) => setTimeout(resolve, 700));
      await route.fulfill({ json: { busy: [] } }).catch(() => {});
    } else
      await route.fulfill({
        json: { busy: [{ appointment_start_time: "09:00", appointment_end_time: "17:00" }] },
      });
  });
  await chooseService(page);
  await chooseDate(page);
  await expect.poll(() => calls).toBe(1);
  const nextDate = await page.evaluate(() => {
    const day = new Date();
    day.setDate(day.getDate() + 2);
    return day.toLocaleDateString("en-US");
  });
  const day = page.locator(`button[data-day="${nextDate}"]`).first();
  if (!(await day.count())) await page.getByRole("button", { name: /next month/i }).click();
  await day.click();
  await expect(page.getByText("No available times for this date")).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue", exact: true })).toBeDisabled();
  await expect.poll(() => calls).toBe(2);
});

for (const width of [320, 390, 768, 1440]) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`all screens fit ${width}px with a ${colorScheme} browser preference`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 1000 });
      await page.emulateMedia({ colorScheme });
      async function checkLayout(name: string) {
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        ).toBe(true);
        await expect(page.locator("[data-theme]:visible")).toHaveAttribute(
          "data-theme",
          name === "landing" ? "dark" : "light",
        );
        await page.screenshot({ path: test.info().outputPath(`${name}.png`), fullPage: true });
      }
      await page.goto("/");
      await expect(page.getByRole("button", { name: "Find my stylist" })).toBeVisible();
      await checkLayout("landing");
      await page.goto("/jane-doe");
      await expect(page.getByRole("heading", { name: "Jane Doe" })).toBeVisible();
      await checkLayout("profile");
      await page.goto("/book/jane-doe");
      await expect(page.getByRole("heading", { name: "Choose your service" })).toBeVisible();
      await checkLayout("services");
      await chooseService(page, false);
      await chooseDate(page);
      await expect(page.getByRole("radio", { name: "10:00 AM", exact: true })).toBeVisible();
      await checkLayout("date-time");
      await page.getByRole("radio", { name: "10:00 AM", exact: true }).check();
      await page.getByRole("button", { name: "Continue", exact: true }).click();
      await checkLayout("details");
      await fillDetails(page);
      await page.getByRole("button", { name: "Review booking" }).click();
      await expect(page.getByRole("heading", { name: "Review your appointment" })).toBeVisible();
      await checkLayout("review");
      await page.getByRole("checkbox", { name: "Consent to SMS communications" }).check();
      await page.getByRole("button", { name: "Confirm booking" }).click();
      await expect(page.getByText("Booking requested", { exact: true })).toBeVisible();
      await checkLayout("confirmation");
    });
  }
}

test("direct confirmation visits have a recovery path", async ({ page }) => {
  await page.goto("/book/jane-doe/confirmation");
  await expect(page.getByRole("heading", { name: "No booking request to show" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Book an appointment" })).toBeVisible();
});

test("profile appearance overrides saved and browser themes across navigation and reload", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  await page.goto("/jane-doe");
  const shell = page.locator("[data-theme]:visible");
  await expect(shell).toHaveAttribute("data-theme", "light");
  await expect(shell).toHaveCSS("background-color", "rgb(242, 242, 242)");
  const book = page.getByRole("link", { name: "Book an appointment" });
  await expect(book).toHaveCSS("background-color", "rgb(118, 84, 71)");
  await expect(book).toHaveCSS("color", "rgb(255, 255, 255)");
  await expect(page.getByRole("button", { name: "Toggle color theme" })).toHaveCount(0);
  await book.click();
  await expect(page.getByRole("heading", { name: "Choose your service" })).toBeVisible();
  await expect(shell).toHaveAttribute("data-theme", "light");
  await expect(shell).toHaveCSS("background-color", "rgb(242, 242, 242)");
  await page.reload();
  await expect(shell).toHaveAttribute("data-theme", "light");
  await page.goto("/book/jane-doe/confirmation");
  await expect(shell).toHaveAttribute("data-theme", "light");
  await expect(page.getByRole("link", { name: "Book an appointment" })).toHaveCSS(
    "background-color",
    "rgb(118, 84, 71)",
  );
});
