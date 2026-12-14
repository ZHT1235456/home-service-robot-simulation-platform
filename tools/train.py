"""Train a compact RGB segmentation network with local, procedurally rendered samples."""
import os
os.environ["OMP_NUM_THREADS"] = "1"
os.environ["OPENBLAS_NUM_THREADS"] = "1"
os.environ["MKL_NUM_THREADS"] = "1"
import json
import numpy as np
from sklearn.neural_network import MLPClassifier
from sklearn.metrics import classification_report
from pathlib import Path

raw = np.fromfile(".test/samples.bin", dtype="<u4")
X = ((raw[:,None] >> np.array([16,8,0])) & 255).astype(np.float32)
y = raw >> 24
rng = np.random.default_rng(528)
print("Population by class",np.bincount(y))
x_train, y_train, test = [], [], []
for label in range(9):
    ix = rng.permutation(np.flatnonzero(y == label))
    sep = int(len(ix)*.85)
    test.extend(ix[sep:])
    draw = rng.choice(ix[:sep], 18000 if not label else 3300, replace=True)
    x_train.extend(X[draw])
    y_train.extend(y[draw])
n = len(y_train)
x_train = np.asarray(x_train) + rng.normal(0,2.15,(n,3))
net = MLPClassifier(hidden_layer_sizes=(32,24),activation="relu",batch_size=384,random_state=92,learning_rate_init=.005,max_iter=110,tol=.000015)
net.fit(x_train / 127.5 - 1, y_train)
pred=net.predict(X[test] / 127.5 - 1)
print(classification_report(y[test],pred,digits=4))
data={"inputs":"rgb","outputs":["background","water","remote","book","toy","plate","coffee","file","mug"],"layers":[]}
for W,b in zip(net.coefs_,net.intercepts_):
    data["layers"].append({"weights":W.round(7).tolist(),"bias":b.round(7).tolist()})
Path("src/vision-model.json").write_text(json.dumps(data,separators=(",",":")),encoding="utf8")
