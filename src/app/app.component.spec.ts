import { TestBed } from '@angular/core/testing';

import { AppComponent } from './app.component';
import { proveedoresDePrueba } from './testing/proveedores';

describe('AppComponent', () => {
  it('crea la aplicación', async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: proveedoresDePrueba(),
    }).compileComponents();

    const fixture = TestBed.createComponent(AppComponent);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('muestra el nombre de la persona que inició sesión en el menú', async () => {
    await TestBed.configureTestingModule({ imports: [AppComponent], providers: proveedoresDePrueba() }).compileComponents();
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Nicoll');
  });
});
