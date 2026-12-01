import { TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';

@Component({ template: '' })
class DummyComponent {}

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([
          { path: 'solve', component: DummyComponent },
          { path: 'demo', component: DummyComponent },
          { path: 'serverinfo', component: DummyComponent },
        ]),
      ],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render the navbar brand', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.navbar-brand')?.textContent).toContain('Sudoku Solver');
  });

  it('should render the navigation links', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const links = Array.from(compiled.querySelectorAll('a.nav-link')).map(a => a.getAttribute('href'));
    expect(links).toEqual(['/solve', '/demo', '/serverinfo']);
  });

  it('should mark the link of the current route as active', async () => {
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/demo');
    fixture.detectChanges();
    await fixture.whenStable();

    const active = (fixture.nativeElement as HTMLElement).querySelectorAll('a.nav-link.active');
    expect(active.length).toBe(1);
    expect(active[0].getAttribute('href')).toBe('/demo');
  });
});
