// src/cita-psicologica/entities/cita-psicologica.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { Profesor } from '../../profesor/entities/profesor.entity';
import { Estudiante } from '../../estudiantes/entities/estudiante.entity';

export enum EstadoCita {
    PENDIENTE = 'pendiente',
    FINALIZADA = 'finalizada',
    RECHAZADA = 'rechazada',
    CANCELADA = 'cancelada',
}

@Entity('cita_psicologica')
export class CitaPsicologica {
    @PrimaryGeneratedColumn()
    id!: number;

    @Column({ name: 'id_estudiante' })
    id_estudiante!: number;

    @ManyToOne(() => Estudiante)
    @JoinColumn({ name: 'id_estudiante' })
    estudiante!: Estudiante;

    @Column({ name: 'id_profesor' })
    id_profesor!: number;

    @ManyToOne(() => Profesor)
    @JoinColumn({ name: 'id_profesor' })
    profesor!: Profesor;

    @Column({ type: 'timestamp', name: 'fecha_cita' })
    fecha_cita!: Date;

    @Column({ type: 'varchar', length: 20, name: 'hora_cita' })
    hora_cita!: string;

    @Column({ type: 'text', nullable: true, name: 'motivo_consulta' })
    motivo_consulta?: string;

    @Column({
        type: 'enum',
        enum: EstadoCita,
        default: EstadoCita.PENDIENTE,
    })
    estado!: EstadoCita;

    @CreateDateColumn({
        type: 'timestamp',
        name: 'fecha_creacion'
    })
    fecha_creacion!: Date;
}