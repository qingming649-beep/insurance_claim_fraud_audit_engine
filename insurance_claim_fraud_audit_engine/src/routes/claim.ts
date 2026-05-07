import { Router, Request, Response } from 'express';
import { ClaimController } from '../controllers/ClaimController';

const router = Router();
const claimController = new ClaimController();

router.post('/submit', (req: Request, res: Response) => {
  return claimController.submitClaim(req, res);
});

export { router as claimRouter };
