// Adapted from Hytale 0.7.2 ProceduralLibrary/logic/OldSimplexNoise.java, 2D path only.
import { hash2D } from './math.mjs';
const STRETCH_CONSTANT_2D = -0.211324865405187, SQUISH_CONSTANT_2D = 0.366025403784439, NORM_CONSTANT_2D = 47;
const gradients = [[5,2],[2,5],[-5,2],[-2,5],[5,-2],[2,-5],[-5,-2],[-2,-5]];
function extrapolate(seed,x,y,dx,dy) { const g = gradients[hash2D(seed,x,y)&7]; return dx*g[0]+dy*g[1]; }
export function oldSimplex2D(seed, offsetSeed, x, y) {

        //Place input coordinates onto grid.
        let stretchOffset = (x + y) * STRETCH_CONSTANT_2D;
        let xs = x + stretchOffset;
        let ys = y + stretchOffset;

        //Floor to get grid coordinates of rhombus (stretched square) super-cell origin.
        let xsb = Math.floor(xs);
        let ysb = Math.floor(ys);

        //Skew out to get actual coordinates of rhombus origin. We'll need these later.
        let squishOffset = (xsb + ysb) * SQUISH_CONSTANT_2D;
        let xb = xsb + squishOffset;
        let yb = ysb + squishOffset;

        //Compute grid coordinates relative to rhombus origin.
        let xins = xs - xsb;
        let yins = ys - ysb;

        //Sum those together to get a value that determines which region we're in.
        let inSum = xins + yins;

        //Positions relative to origin point.
        let dx0 = x - xb;
        let dy0 = y - yb;

        //We'll be defining these inside the next block and using them afterwards.
        let dx_ext, dy_ext;
        let xsv_ext, ysv_ext;

        let value = 0;

        //Contribution (1,0)
        let dx1 = dx0 - 1 - SQUISH_CONSTANT_2D;
        let dy1 = dy0 - 0 - SQUISH_CONSTANT_2D;
        let attn1 = 2 - dx1 * dx1 - dy1 * dy1;
        if (attn1 > 0) {
            attn1 *= attn1;
            value += attn1 * attn1 * extrapolate(offsetSeed, xsb + 1, ysb + 0, dx1, dy1);
        }

        //Contribution (0,1)
        let dx2 = dx0 - 0 - SQUISH_CONSTANT_2D;
        let dy2 = dy0 - 1 - SQUISH_CONSTANT_2D;
        let attn2 = 2 - dx2 * dx2 - dy2 * dy2;
        if (attn2 > 0) {
            attn2 *= attn2;
            value += attn2 * attn2 * extrapolate(offsetSeed, xsb + 0, ysb + 1, dx2, dy2);
        }

        if (inSum <= 1) { //We're inside the triangle (2-Simplex) at (0,0)
            let zins = 1 - inSum;
            if (zins > xins || zins > yins) { //(0,0) is one of the closest two triangular vertices
                if (xins > yins) {
                    xsv_ext = xsb + 1;
                    ysv_ext = ysb - 1;
                    dx_ext = dx0 - 1;
                    dy_ext = dy0 + 1;
                } else {
                    xsv_ext = xsb - 1;
                    ysv_ext = ysb + 1;
                    dx_ext = dx0 + 1;
                    dy_ext = dy0 - 1;
                }
            } else { //(1,0) and (0,1) are the closest two vertices.
                xsv_ext = xsb + 1;
                ysv_ext = ysb + 1;
                dx_ext = dx0 - 1 - 2 * SQUISH_CONSTANT_2D;
                dy_ext = dy0 - 1 - 2 * SQUISH_CONSTANT_2D;
            }
        } else { //We're inside the triangle (2-Simplex) at (1,1)
            let zins = 2 - inSum;
            if (zins < xins || zins < yins) { //(0,0) is one of the closest two triangular vertices
                if (xins > yins) {
                    xsv_ext = xsb + 2;
                    ysv_ext = ysb + 0;
                    dx_ext = dx0 - 2 - 2 * SQUISH_CONSTANT_2D;
                    dy_ext = dy0 + 0 - 2 * SQUISH_CONSTANT_2D;
                } else {
                    xsv_ext = xsb + 0;
                    ysv_ext = ysb + 2;
                    dx_ext = dx0 + 0 - 2 * SQUISH_CONSTANT_2D;
                    dy_ext = dy0 - 2 - 2 * SQUISH_CONSTANT_2D;
                }
            } else { //(1,0) and (0,1) are the closest two vertices.
                dx_ext = dx0;
                dy_ext = dy0;
                xsv_ext = xsb;
                ysv_ext = ysb;
            }
            xsb += 1;
            ysb += 1;
            dx0 = dx0 - 1 - 2 * SQUISH_CONSTANT_2D;
            dy0 = dy0 - 1 - 2 * SQUISH_CONSTANT_2D;
        }

        //Contribution (0,0) or (1,1)
        let attn0 = 2 - dx0 * dx0 - dy0 * dy0;
        if (attn0 > 0) {
            attn0 *= attn0;
            value += attn0 * attn0 * extrapolate(offsetSeed, xsb, ysb, dx0, dy0);
        }

        //Extra Vertex
        let attn_ext = 2 - dx_ext * dx_ext - dy_ext * dy_ext;
        if (attn_ext > 0) {
            attn_ext *= attn_ext;
            value += attn_ext * attn_ext * extrapolate(offsetSeed, xsv_ext, ysv_ext, dx_ext, dy_ext);
        }

        return value / NORM_CONSTANT_2D;
    }

