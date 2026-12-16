import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UtilizadoresPage } from './utilizadores.page';
import { UserAdminService } from '../../services/user-admin.service';

describe('UtilizadoresPage', () => {
  let component: UtilizadoresPage;
  let fixture: ComponentFixture<UtilizadoresPage>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: UserAdminService, useValue: { listar: async () => [] } }]
    });
    fixture = TestBed.createComponent(UtilizadoresPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
