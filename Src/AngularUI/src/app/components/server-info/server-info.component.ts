
import { Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { SudokuService } from '../../services/sudoku.service';

@Component({
  selector: 'app-server-info',
  templateUrl: './server-info.component.html',
  styleUrls: ['./server-info.component.css'],
  imports: []
})
export class ServerInfoComponent {
  private sudokuService = inject(SudokuService);

  serverInfoResource = rxResource({
    stream: () => this.sudokuService.getServerInfo()
  });

  serverInfo = computed(() => this.serverInfoResource.hasValue() ? this.serverInfoResource.value() : undefined);
}
