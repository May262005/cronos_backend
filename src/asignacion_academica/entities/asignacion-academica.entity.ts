import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Profesor } from '../../profesor/entities/profesor.entity';
import { Asignatura } from '../../asignatura/entities/asignatura.entity';
import { Periodo } from '../../periodo/entities/periodo.entity';
import { Grupo } from '../../grupo/entities/grupo.entity';
import { Aula } from '../../aula/entities/aula.entity';

@Entity({ name: 'asignacion_academica' })
export class AsignacionAcademica {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'int' })
  id_profesor!: number;

  @Column({ type: 'int' })
  id_asignatura!: number;

  @Column({ type: 'int' })
  id_periodo!: number;

  @Column({ type: 'int' })
  id_grupo!: number;

  @Column({ type: 'int', nullable: true })
  id_aula!: number | null;

  @Column({ type: 'int', nullable: true, default: 0 })
  horas_semanales!: number | null;

  @Column({ type: 'boolean', default: true })
  activo!: boolean;

  @CreateDateColumn({ type: 'timestamptz', name: 'creado_en' })
  creado_en!: Date;

  @ManyToOne(() => Profesor, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_profesor' })
  profesor!: Profesor;

  @ManyToOne(() => Asignatura, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_asignatura' })
  asignatura!: Asignatura;

  @ManyToOne(() => Periodo, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_periodo' })
  periodo!: Periodo;

  @ManyToOne(() => Grupo, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_grupo' })
  grupo!: Grupo;

  @ManyToOne(() => Aula, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'id_aula' })
  aula!: Aula | null;
}