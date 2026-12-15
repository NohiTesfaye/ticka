import {
  Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, OneToMany,
  PrimaryColumn, PrimaryGeneratedColumn, ValueTransformer,
} from 'typeorm';

export enum Role { ATTENDEE = 'ATTENDEE', ORGANIZER = 'ORGANIZER', ADMIN = 'ADMIN' }
export enum OrganizerStatus { PENDING = 'PENDING', APPROVED = 'APPROVED', REJECTED = 'REJECTED' }
export enum EventStatus { DRAFT = 'DRAFT', PENDING = 'PENDING', PUBLISHED = 'PUBLISHED', CANCELLED = 'CANCELLED' }
export enum OrderStatus { PENDING = 'PENDING', PAID = 'PAID', FAILED = 'FAILED', EXPIRED = 'EXPIRED' }
export enum TicketStatus { VALID = 'VALID', USED = 'USED', CANCELLED = 'CANCELLED' }
export enum ProviderName { MOCK = 'MOCK', CHAPA = 'CHAPA' }

// numeric -> JS number
const money: ValueTransformer = {
  to: (v: number) => v,
  from: (v: string | null) => (v === null || v === undefined ? v : Number(v)),
};

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() name: string;
  @Index({ unique: true }) @Column() email: string;
  @Column() passwordHash: string;
  @Column({ type: 'varchar', default: Role.ATTENDEE }) role: Role;
  @Column({ default: true }) isActive: boolean;
  @Column({ type: 'varchar', nullable: true }) organizerStatus: OrganizerStatus | null;
  @CreateDateColumn() createdAt: Date;
}

@Entity('events')
@Index(['startsAt', 'status'])
export class Event {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column('uuid') organizerId: string;
  @ManyToOne(() => User) @JoinColumn({ name: 'organizer_id' }) organizer: User;
  @Column() title: string;
  @Column('text') description: string;
  @Column() venue: string;
  @Column() city: string;
  @Column({ type: 'timestamptz' }) startsAt: Date;
  @Column({ type: 'timestamptz' }) endsAt: Date;
  @Column({ type: 'varchar', nullable: true }) imageUrl: string | null;
  @Column({ type: 'varchar', default: EventStatus.DRAFT }) status: EventStatus;
  @CreateDateColumn() createdAt: Date;
  @OneToMany(() => TicketType, (t) => t.event) ticketTypes: TicketType[];
}

@Entity('ticket_types')
export class TicketType {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column('uuid') eventId: string;
  @ManyToOne(() => Event, (e) => e.ticketTypes, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'event_id' }) event: Event;
  @Column() name: string;
  @Column({ type: 'numeric', precision: 12, scale: 2, transformer: money }) priceEtb: number;
  @Column({ type: 'int' }) quantityTotal: number;
  @Column({ type: 'int', default: 0 }) quantitySold: number;
  @Column({ type: 'timestamptz', nullable: true }) saleEndsAt: Date | null;
}

@Entity('orders')
export class Order {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Index() @Column('uuid') userId: string;
  @ManyToOne(() => User) @JoinColumn({ name: 'user_id' }) user: User;
  @Column({ type: 'numeric', precision: 12, scale: 2, transformer: money }) totalEtb: number;
  @Column({ type: 'varchar', default: OrderStatus.PENDING }) status: OrderStatus;
  @Column({ type: 'varchar', nullable: true }) paymentRef: string | null;
  @CreateDateColumn() createdAt: Date;
  @OneToMany(() => OrderItem, (i) => i.order) items: OrderItem[];
  @OneToMany(() => Payment, (p) => p.order) payments: Payment[];
}

@Entity('order_items')
export class OrderItem {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column('uuid') orderId: string;
  @ManyToOne(() => Order, (o) => o.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' }) order: Order;
  @Column('uuid') ticketTypeId: string;
  @ManyToOne(() => TicketType) @JoinColumn({ name: 'ticket_type_id' }) ticketType: TicketType;
  @Column({ type: 'int' }) quantity: number;
  @Column({ type: 'numeric', precision: 12, scale: 2, transformer: money }) unitPriceEtb: number;
}

@Entity('tickets')
export class Ticket {
  @PrimaryColumn('uuid') id: string; // generated in code so it can be signed into the QR token
  @Column('uuid') orderItemId: string;
  @ManyToOne(() => OrderItem) @JoinColumn({ name: 'order_item_id' }) orderItem: OrderItem;
  @Column('uuid') eventId: string;
  @ManyToOne(() => Event) @JoinColumn({ name: 'event_id' }) event: Event;
  @Column('uuid') ownerId: string;
  @ManyToOne(() => User) @JoinColumn({ name: 'owner_id' }) owner: User;
  @Index() @Column() qrToken: string;
  @Column({ type: 'varchar', default: TicketStatus.VALID }) status: TicketStatus;
  @Column({ type: 'timestamptz', nullable: true }) checkedInAt: Date | null;
  @Column({ type: 'uuid', nullable: true }) checkedInBy: string | null;
  @CreateDateColumn() createdAt: Date;
}

@Entity('payments')
export class Payment {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column('uuid') orderId: string;
  @ManyToOne(() => Order, (o) => o.payments, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' }) order: Order;
  @Column({ type: 'varchar' }) provider: ProviderName;
  @Column({ unique: true }) txRef: string;
  @Column({ type: 'varchar', default: 'PENDING' }) status: string; // PENDING | SUCCESS | FAILED
  @Column({ type: 'jsonb', nullable: true }) rawPayload: Record<string, unknown> | null;
  @CreateDateColumn() createdAt: Date;
}

export const ALL_ENTITIES = [User, Event, TicketType, Order, OrderItem, Ticket, Payment];
