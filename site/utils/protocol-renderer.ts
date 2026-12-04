import { DebugFrame, ShapeType, JointType, DebugBody, DebugFixture, DebugJoint } from "./physics-protocol";

const ANIMSCALE = 100;

export class ProtocolRenderer {
	private ctx: CanvasRenderingContext2D;
	private canvas: HTMLCanvasElement;
	public zoom: number = 1.0;
	public offsetX: number = 0;
	public offsetY: number = 0;

	constructor(canvas: HTMLCanvasElement) {
		this.canvas = canvas;
		this.ctx = canvas.getContext("2d")!;
		this.offsetX = canvas.width / 2;
		this.offsetY = canvas.height / 2;
	}

	fitVerticalRange(top: number, bottom: number) {
		const height = this.canvas.height;
		this.zoom = Math.min(this.zoom, height / ((bottom - top) * ANIMSCALE));
		const scale = this.zoom * ANIMSCALE;
		this.offsetY = Math.max(-top * scale, Math.min(this.offsetY, height - bottom * scale));
	}

	fitHorizontalRange(width: number) {
		this.zoom = Math.min(this.zoom, this.canvas.width / (width * ANIMSCALE));
	}

	render(frame: DebugFrame, overlay?: (ctx: CanvasRenderingContext2D, state: any) => void, state?: any) {
		this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
		this.ctx.save();
		this.ctx.translate(this.offsetX, this.offsetY);
		this.ctx.scale(this.zoom, this.zoom);

		for (const body of frame.bodies) {
			this.drawBody(body, frame.interpolationAlpha);
		}

		for (const joint of frame.joints) {
			this.drawJoint(joint);
		}

		if (overlay) {
			this.ctx.scale(ANIMSCALE, ANIMSCALE);
			overlay(this.ctx, state);
		}
		this.ctx.restore();
	}

	private drawBody(body: DebugBody, alpha: number) {
		// Simplified interpolation for now (assuming protocol already handled some or we just use current)
		const x = body.x * ANIMSCALE;
		const y = body.y * ANIMSCALE;
		const r = body.r;

		for (const fixture of body.fixtures) {
			this.drawFixture(x, y, r, fixture, body.color, body.isSleeping);
		}
	}

	private drawFixture(
		bx: number,
		by: number,
		br: number,
		fixture: DebugFixture,
		color?: string,
		isSleeping?: boolean,
	) {
		const cos = Math.cos(br);
		const sin = Math.sin(br);
		const lx = fixture.localX * ANIMSCALE;
		const ly = fixture.localY * ANIMSCALE;

		const fx = bx + (lx * cos - ly * sin);
		const fy = by + (lx * sin + ly * cos);
		const fr = br + fixture.localR;

		this.ctx.save();
		this.ctx.strokeStyle = color || "#f1f5f9";
		this.ctx.lineWidth = 2;
		if (isSleeping) {
			this.ctx.globalAlpha = 0.5;
			this.ctx.setLineDash([2, 2]);
		}
		this.ctx.beginPath();

		switch (fixture.shape) {
			case ShapeType.CIRCLE:
				const radius = (fixture.radius || 0.1) * ANIMSCALE;
				this.ctx.arc(fx, fy, radius, 0, 2 * Math.PI);
				this.ctx.moveTo(fx, fy);
				this.ctx.lineTo(fx + Math.cos(fr) * radius, fy + Math.sin(fr) * radius);
				break;
			case ShapeType.BOX:
			case ShapeType.AABB:
				const w = (fixture.width || 0.1) * ANIMSCALE;
				const h = (fixture.height || 0.1) * ANIMSCALE;
				this.ctx.translate(fx, fy);
				this.ctx.rotate(fr);
				this.ctx.rect(-w / 2, -h / 2, w, h);
				break;
			case ShapeType.POINT:
				this.ctx.arc(fx, fy, 2, 0, 2 * Math.PI);
				this.ctx.fillStyle = color || "#f1f5f9";
				this.ctx.fill();
				break;
			case ShapeType.POLYGON:
				if (fixture.points && fixture.points.length > 0) {
					this.ctx.translate(fx, fy);
					this.ctx.rotate(fr);
					this.ctx.moveTo(fixture.points[0].x * ANIMSCALE, fixture.points[0].y * ANIMSCALE);
					for (let i = 1; i < fixture.points.length; i++) {
						this.ctx.lineTo(fixture.points[i].x * ANIMSCALE, fixture.points[i].y * ANIMSCALE);
					}
					this.ctx.closePath();
				}
				break;
			case ShapeType.ELLIPSE:
				this.ctx.translate(fx, fy);
				this.ctx.rotate(fr);
				this.ctx.ellipse(
					0,
					0,
					(fixture.width || 0.1) * ANIMSCALE,
					(fixture.height || 0.1) * ANIMSCALE,
					0,
					0,
					2 * Math.PI,
				);
				break;
			case ShapeType.CAPSULE:
				const cr = (fixture.radius || 0.1) * ANIMSCALE;
				const ch = (fixture.height || 0.1) * ANIMSCALE;
				const halfL = Math.max(0, ch / 2 - cr);
				this.ctx.translate(fx, fy);
				this.ctx.rotate(fr);

				this.ctx.arc(0, -halfL, cr, Math.PI, 0);
				this.ctx.lineTo(cr, halfL);
				this.ctx.arc(0, halfL, cr, 0, Math.PI);
				this.ctx.lineTo(-cr, -halfL);
				this.ctx.closePath();
				break;
		}
		this.ctx.stroke();
		this.ctx.restore();
	}

	private drawJoint(joint: DebugJoint) {
		this.ctx.save();
		const ax = joint.anchorA.x * ANIMSCALE;
		const ay = joint.anchorA.y * ANIMSCALE;
		const dx = joint.anchorB.x * ANIMSCALE - ax;
		const dy = joint.anchorB.y * ANIMSCALE - ay;
		this.ctx.beginPath();
		this.ctx.moveTo(ax, ay);
		if (joint.type === JointType.SPRING) {
			// Fewer turns on short screen-space spans keep adjacent coils distinguishable.
			const pixels = Math.hypot(dx, dy) * this.zoom;
			const turns = Math.max(1, Math.min(5, Math.floor(pixels / 5)));
			this.ctx.strokeStyle = joint.color ?? "#cbd5e1";
			this.ctx.lineWidth = 1.1 / this.zoom;
			this.ctx.lineJoin = "round";
			for (let i = 0; i < 2 * turns; i++) {
				const t = 0.2 + (0.6 * (i + 0.5)) / (2 * turns);
				const side = (i % 2 ? 1 : -1) * Math.min(0.15, 3 / Math.max(1, pixels));
				this.ctx.lineTo(ax + t * dx - side * dy, ay + t * dy + side * dx);
			}
		} else {
			this.ctx.strokeStyle = "#4ade80";
			this.ctx.setLineDash([2, 2]);
		}
		this.ctx.lineTo(ax + dx, ay + dy);
		this.ctx.stroke();
		this.ctx.restore();
	}
}
