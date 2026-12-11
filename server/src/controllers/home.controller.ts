import { Request, Response } from "express";

export const home = (_req:  Request, res: Response)=> {
    res.send("<h1> hello, welcome to home</h1>");
}