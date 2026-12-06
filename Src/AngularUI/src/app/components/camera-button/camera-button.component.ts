import { Component, DestroyRef, ElementRef, effect, inject, input, output, signal, viewChild } from '@angular/core';

/**
 * Button which delivers a photo:
 * - touch devices (iPad, phone): the camera app of the device
 * - other devices (PC): a live preview of the webcam, or an image file
 */
@Component({
  selector: 'app-camera-button',
  templateUrl: './camera-button.component.html',
  styleUrls: ['./camera-button.component.css']
})
export class CameraButtonComponent {

  disabled = input(false);
  photo = output<Blob>();

  previewOpen = signal(false);
  stream = signal<MediaStream | undefined>(undefined);
  cameraError = signal('');
  videoReady = signal(false);

  private fileInput = viewChild.required<ElementRef<HTMLInputElement>>('fileInput');
  private video = viewChild<ElementRef<HTMLVideoElement>>('video');

  constructor() {
    // the video element exists only after the preview is rendered
    effect(() => {
      const video = this.video()?.nativeElement;
      if (video) {
        video.srcObject = this.stream() ?? null;
      }
    });
    inject(DestroyRef).onDestroy(() => this.close());
  }

  open() {
    // browsers offer the webcam only via https or on localhost
    const touch = window.matchMedia?.('(pointer: coarse)').matches;
    if (touch || !navigator.mediaDevices?.getUserMedia) {
      this.chooseFile();
      return;
    }
    this.openPreview();
  }

  chooseFile() {
    this.fileInput().nativeElement.click();
  }

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';     // allows to select the same file again
    if (file) {
      this.close();
      this.photo.emit(file);
    }
  }

  private async openPreview() {
    this.cameraError.set('');
    this.videoReady.set(false);
    this.previewOpen.set(true);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }
      });
      // closed (or opened twice) while waiting for the permission of the user
      if (!this.previewOpen() || this.stream()) {
        this.stop(stream);
        return;
      }
      this.stream.set(stream);
    } catch {
      this.cameraError.set('No camera available.');
    }
  }

  takePhoto() {
    const video = this.video()!.nativeElement;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')!.drawImage(video, 0, 0);

    canvas.toBlob(blob => {
      if (blob && this.previewOpen()) {
        this.close();
        this.photo.emit(blob);
      }
    }, 'image/jpeg', 0.92);
  }

  close() {
    const stream = this.stream();
    if (stream) {
      this.stop(stream);
    }
    this.stream.set(undefined);
    this.previewOpen.set(false);
  }

  private stop(stream: MediaStream) {
    stream.getTracks().forEach(track => track.stop());    // switches the camera off
  }
}
