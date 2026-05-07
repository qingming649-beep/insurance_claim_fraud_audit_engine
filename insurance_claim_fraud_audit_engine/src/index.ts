import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import { claimRouter } from './routes/claim';

const app: Express = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.get('/', (req: Request, res: Response) => {
  res.json({
    message: '保险理赔欺诈审核引擎 API',
    version: '1.0.0',
    endpoints: {
      submitClaim: 'POST /api/claims/submit'
    }
  });
});

app.use('/api/claims', claimRouter);

app.listen(port, () => {
  console.log(`保险理赔欺诈审核引擎运行在端口 ${port}`);
});
