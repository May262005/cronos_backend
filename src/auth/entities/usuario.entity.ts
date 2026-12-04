import {
  Entity, Column, PrimaryGeneratedColumn, CreateDateColumn,
  OneToOne, ManyToOne, JoinColumn,
} from 'typeorm';
import { Profesor } from '../../profesor/entities/profesor.entity';
import { Estudiante } from '../../estudiantes/entities/estudiante.entity';
import { Division } from '../../division/entities/division.entity';
import { Turno } from '../../turno/entities/turno.entity';

@Entity('usuario')
export class Usuario {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 100 })
  nombre: string;

  @Column({ type: 'varchar', length: 100 })
  apellido_paterno: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  apellido_materno: string;

  @Column({ type: 'varchar', length: 255, unique: true })
  correo_electronico: string;

  @Column({ type: 'varchar', length: 255 })
  contrasena: string;

  @Column({ type: 'varchar', default: 'estudiante' })
  rol: string;

  @Column({ type: 'integer', nullable: true })
  id_avatar: number | null;

  @Column({ type: 'integer', nullable: true })
  id_division: number | null;

  @Column({ type: 'integer', nullable: true })
  id_turno: number | null;

  @Column({ name: 'debe_cambiar_contrasena', type: 'boolean', default: true })
  debe_cambiar_contrasena!: boolean;

  @ManyToOne(() => Division, { nullable: true })
  @JoinColumn({ name: 'id_division' })
  division: Division;

  @ManyToOne(() => Turno, { nullable: true })
  @JoinColumn({ name: 'id_turno' })
  turno: Turno;

  @CreateDateColumn({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  fecha_registro: Date;

  @OneToOne(() => Profesor, (profesor) => profesor.usuario)
  profesor: Profesor;

  @OneToOne(() => Estudiante, (estudiante) => estudiante.usuario)
  estudiante: Estudiante;
}