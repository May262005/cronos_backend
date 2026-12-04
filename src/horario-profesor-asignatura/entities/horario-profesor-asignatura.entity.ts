import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import { Grupo } from '../../grupo/entities/grupo.entity';
import { Aula } from '../../aula/entities/aula.entity';
import { AsignacionAcademica } from '../../asignacion_academica/entities/asignacion-academica.entity';

@Entity('horario_clases')
export class HorarioProfesorAsignatura {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'id_asignacion_academica' })
  id_asignacion_academica!: number;

  @Column({ type: 'int', nullable: true })
  id_aula!: number | null;

  @Column()
  id_grupo!: number;

  @Column({ type: 'smallint' })
  dia!: number; // 1=Lunes, ..., 6=Sábado

  @Column({ type: 'time' })
  hora!: string;

  @Column({ type: 'boolean', default: false })
  publicado!: boolean;

  @ManyToOne(() => Grupo)
  @JoinColumn({ name: 'id_grupo' })
  grupo!: Grupo;

  @ManyToOne(() => Aula, { nullable: true })
  @JoinColumn({ name: 'id_aula' })
  aula?: Aula | null;

  @ManyToOne(() => AsignacionAcademica, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'id_asignacion_academica' })
  asignacionAcademica!: AsignacionAcademica;
}
