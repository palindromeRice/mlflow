import datasets
import pytest

import mlflow.data
from mlflow.data.digest_utils import MAX_ROWS, compute_pandas_digest


@pytest.mark.parametrize("num_rows", [MAX_ROWS, MAX_ROWS + 1])
def test_digest_distinguishes_datasets_with_identical_prefix_and_different_lengths(num_rows):
    shorter = datasets.Dataset.from_dict({"value": [1] * num_rows})
    longer = datasets.Dataset.from_dict({"value": [1] * (num_rows + 1)})

    assert (
        mlflow.data.from_huggingface(shorter).digest != mlflow.data.from_huggingface(longer).digest
    )


@pytest.mark.parametrize("num_rows", [1, MAX_ROWS])
def test_digest_preserves_untruncated_dataset_digest(num_rows):
    ds = datasets.Dataset.from_dict({"value": list(range(num_rows))})
    assert mlflow.data.from_huggingface(ds).digest == compute_pandas_digest(ds.to_pandas())
